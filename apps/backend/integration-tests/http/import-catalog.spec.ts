import { existsSync } from "fs"
import { mkdtemp, rm, writeFile } from "fs/promises"
import { tmpdir } from "os"
import { join } from "path"
import sharp from "sharp"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { CatalogProduct } from "../../src/lib/catalog-import"
import { BRAND_MODULE } from "../../src/modules/brand"
import type BrandModuleService from "../../src/modules/brand/service"
import { UPLOADED_MEDIA_MODULE } from "../../src/modules/uploaded-media"
import type UploadedMediaService from "../../src/modules/uploaded-media/service"
import importCatalog from "../../src/scripts/import-catalog"
import { setupEgyptStore } from "../../src/scripts/setup-egypt-store"
import setupHealthGoalTags from "../../src/scripts/setup-health-goal-tags"
import { importCatalogProductWorkflow } from "../../src/workflows/import-catalog-product"

jest.setTimeout(240 * 1000)

const SHEET = [
  "Product Handle,Product Title,Product Description,Brand,Category,Health Goal,Variant Title,Variant Description,Variant SKU,Variant Price EGP,Variant Option 1 Name,Variant Option 1 Value,Variant Option 2 Name,Variant Option 2 Value,Stock Quantity,Status",
  "test-whey,Test Whey,Protein,Test Brand,Protein,muscle-recovery,Vanilla / 1 kg,1 kg,T-VAN,2200,Flavor,Vanilla,Size,1 kg,5,published",
  "test-whey,Test Whey,Protein,Test Brand,Protein,muscle-recovery,Mango / 1 kg,,T-MAN,2300.50,Flavor,Mango,Size,1 kg,0,published",
].join("\r\n")

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    describe("catalog import", () => {
      let root: string
      let locationId: string
      let categoryId: string
      const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const run = (...args: string[]) => importCatalog({ container: getContainer(), args: [join(root, "sheet.csv"), ...args] })
      const products = async () => (await query().graph({
        entity: "product",
        fields: ["handle", "status", "metadata", "thumbnail", "images.url", "brand.name", "tags.value", "variants.sku", "variants.thumbnail", "variants.metadata", "variants.prices.amount", "variants.prices.currency_code", "variants.inventory_items.inventory.location_levels.stocked_quantity"],
      })).data

      beforeEach(async () => {
        const container = getContainer()
        locationId = (await setupEgyptStore(container), (await container.resolve(Modules.STOCK_LOCATION).listStockLocations({}))[0].id)
        await setupHealthGoalTags({ container, args: [] })
        categoryId = (await container.resolve(Modules.PRODUCT).createProductCategories({ name: "Protein", handle: "protein", is_active: true })).id
        root = await mkdtemp(join(tmpdir(), "vi2-import-"))
        await writeFile(join(root, "sheet.csv"), SHEET)
      })
      afterEach(() => rm(root, { recursive: true, force: true }))

      it("writes nothing on a dry run, or without a bucket unless local files are allowed", async () => {
        await run()
        await expect(run("apply")).rejects.toThrow("S3_*")
        expect(await products()).toEqual([])
        expect(await getContainer().resolve<BrandModuleService>(BRAND_MODULE).listBrands({})).toEqual([])
      })

      it("creates the product with its brand, prices and stock, and skips it the next time", async () => {
        await run("apply", "local-files")
        await getContainer().resolve(Modules.PRODUCT).updateProducts({ handle: "test-whey" }, { title: "Renamed in Admin" })
        await run("apply", "local-files")
        const [product, ...others] = await products()
        expect(others).toEqual([])
        expect(product).toEqual(expect.objectContaining({ handle: "test-whey", status: "published", brand: expect.objectContaining({ name: "Test Brand" }), tags: [expect.objectContaining({ value: "muscle-recovery" })] }))
        const bySku = Object.fromEntries(product.variants.map((variant) => [variant.sku, variant]))
        expect(bySku["T-VAN"]).toEqual(expect.objectContaining({ metadata: { description: "1 kg" }, prices: [expect.objectContaining({ amount: 2200, currency_code: "egp" })] }))
        expect(bySku["T-MAN"].prices[0]!.amount).toBe(2300.5)
        const stock = (sku: string) => (bySku[sku] as unknown as { inventory_items: { inventory: { location_levels: { stocked_quantity: number }[] } }[] }).inventory_items[0].inventory.location_levels[0].stocked_quantity
        expect([stock("T-VAN"), stock("T-MAN")]).toEqual([5, 0])
        const [renamed] = await getContainer().resolve(Modules.PRODUCT).listProducts({ handle: "test-whey" })
        expect(renamed.title).toBe("Renamed in Admin")
      })

      it("refuses a sheet with a problem before writing anything", async () => {
        await writeFile(join(root, "sheet.csv"), SHEET.replace("T-MAN", ""))
        await expect(run("apply", "local-files")).rejects.toThrow("Nothing was changed")
        expect(await products()).toEqual([])
      })

      describe("with photos", () => {
        const product = (sku: string): CatalogProduct => ({
          handle: `photo-${sku.toLowerCase()}`, title: "Photo", description: "Photo", brand: "Test Brand", category: "Protein", status: "published",
          photos: ["front.png"], label: { files: ["label.png"] },
          variants: [{ title: "One", sku, price: 10, stock: 1, options: { Size: "One" }, photo: "one.png", label: { files: ["own-label.png"] } }],
        })
        let ids: { brand_id: string, category_id: string, option_ids: Record<string, string>, location_id: string }
        const importProduct = (planned: CatalogProduct) => importCatalogProductWorkflow(getContainer()).run({ input: { product: planned, root, ...ids } })
        const tracked = () => getContainer().resolve<UploadedMediaService>(UPLOADED_MEDIA_MODULE).listUploadedMedias({})
        const createFiles = () => jest.spyOn(getContainer().resolve(Modules.FILE), "createFiles")
        const isStored = (id: string) => existsSync(join(process.cwd(), "static", id))

        beforeEach(async () => {
          const image = await sharp({ create: { width: 20, height: 20, channels: 3, background: "#ffffff" } }).png().toBuffer()
          await Promise.all(["front.png", "one.png", "label.png", "own-label.png"].map((name) => writeFile(join(root, name), image)))
          const brand = await getContainer().resolve<BrandModuleService>(BRAND_MODULE).createBrands({ name: "Test Brand", slug: "test-brand", status: "active" })
          const [size] = await getContainer().resolve(Modules.PRODUCT).createProductOptions([{ title: "Size", values: ["One"], is_exclusive: false }])
          ids = { brand_id: brand.id, category_id: categoryId, option_ids: { Size: size.id }, location_id: locationId }
        })
        afterEach(() => jest.restoreAllMocks())

        it("saves the photo and label links, and tracks only the photos for cleanup", async () => {
          await importProduct(product("P-1"))
          const [saved] = await products()
          const [variant] = saved.variants
          expect(saved.thumbnail).toMatch(/products\/.*\.webp$/)
          expect(saved.images).toHaveLength(1)
          expect(saved.metadata!.nutrition_label_url).toMatch(/nutrition\/.*\.webp$/)
          expect(variant.metadata!.nutrition_label_url).toMatch(/nutrition\/.*\.webp$/)
          expect(variant.metadata!.nutrition_label_url).not.toBe(saved.metadata!.nutrition_label_url)
          expect((await tracked()).map((file) => file.url).sort()).toEqual([saved.thumbnail, variant.thumbnail].sort())
        })

        it.each([
          ["a photo cannot be read", async () => { await writeFile(join(root, "own-label.png"), "not an image"); return product("P-2") }, "own-label.png"],
          ["the product is refused", async () => { await importProduct(product("P-2")); return { ...product("P-2"), handle: "second" } }, "SKU P-2 already exists"],
          ["the stock cannot be saved", async () => { ids.location_id = "sloc_missing"; return product("P-2") }, "sloc_missing"],
        ])("leaves no product and no files behind when %s", async (_name, arrange, reason) => {
          const planned = await arrange()
          const before = { products: (await products()).length, tracked: (await tracked()).length }
          const spy = createFiles()
          await expect(importProduct(planned)).rejects.toEqual(expect.objectContaining({ message: expect.stringContaining(reason) }))
          const files = await Promise.all(spy.mock.results.map((result) => result.value as Promise<{ id: string }>))
          expect(files.length).toBeGreaterThan(0)
          expect(files.filter((file) => isStored(file.id))).toEqual([])
          expect({ products: (await products()).length, tracked: (await tracked()).length }).toEqual(before)
        })
      })
    })
  },
})
