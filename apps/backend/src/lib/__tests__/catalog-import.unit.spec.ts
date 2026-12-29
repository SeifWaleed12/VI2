import sharp from "sharp"
import { imagesOf, parseCsv, planCatalog, type PhotoListProduct } from "../catalog-import"
import { joinOnBackground } from "../media"

const HEADER = ["Product Handle", "Product Title", "Product Description", "Brand", "Category", "Health Goal", "Variant Title", "Variant Description", "Variant SKU", "Variant Price EGP", "Variant Option 1 Name", "Variant Option 1 Value", "Variant Option 2 Name", "Variant Option 2 Value", "Stock Quantity", "Status"]
const row = (changes: Record<string, string> = {}) => {
  const values: Record<string, string> = {
    "Product Handle": "whey", "Product Title": "Whey", "Product Description": "Protein", Brand: "ON", Category: "Protein", "Health Goal": "muscle-recovery",
    "Variant Title": "Vanilla / 1 kg", "Variant Description": "1 kg", "Variant SKU": "W-VAN", "Variant Price EGP": "2200",
    "Variant Option 1 Name": "Flavor", "Variant Option 1 Value": "Vanilla", "Variant Option 2 Name": "Size", "Variant Option 2 Value": "1 kg",
    "Stock Quantity": "2", Status: "published", ...changes,
  }
  return HEADER.map((name) => values[name])
}
const banana = { "Variant Title": "Banana / 1 kg", "Variant SKU": "W-BAN", "Variant Option 1 Value": "Banana" }
const listed = (changes: Partial<PhotoListProduct> = {}): PhotoListProduct => ({ handle: "whey", folder: "01_whey", gallery: ["front.png"], nutrition_label: null, variants: [], ...changes })

describe("catalog sheet as CSV", () => {
  it("reads quotes, separators and line breaks inside a cell, and Excel's byte order mark", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, ""y""\nz",2\r\n')).toEqual([["a", "b"], ['x, "y"\nz', "2"], [""]])
  })
  it("accepts the semicolons Excel writes in some regions", () => {
    expect(parseCsv("a;b\n1,5;2")).toEqual([["a", "b"], ["1,5", "2"]])
  })
})

describe("catalog plan", () => {
  it("groups rows into a product with its prices, stock and options", () => {
    const { products, problems } = planCatalog([HEADER, row(), row(banana), [""]], [listed()])
    expect(problems).toEqual([])
    expect(products).toEqual([expect.objectContaining({ handle: "whey", brand: "ON", health_goal: "muscle-recovery", status: "published" })])
    expect(products[0].variants).toEqual([
      expect.objectContaining({ sku: "W-VAN", price: 2200, stock: 2, options: { Flavor: "Vanilla", Size: "1 kg" } }),
      expect.objectContaining({ sku: "W-BAN" }),
    ])
  })

  it("finds each photo and label, and stores a shared file once", () => {
    const own = { dir: "prepared", file: "van.png" }
    const { products: [product], warnings } = planCatalog([HEADER, row(), row(banana)], [listed({
      nutrition_label: { file: "right.png", second_file: "left.png", background: "#000000" },
      variants: [{ sku: "W-VAN", photo: "front.png", nutrition_label: own }, { sku: "W-BAN", photo: own, nutrition_label: own, note: "photo shows 2 kg" }],
    })])
    const folder = "myairbridge-oQoa3BRLzRt/01_whey"
    expect(imagesOf(product)).toEqual({
      photos: [`${folder}/front.png`, "prepared/van.png"],
      labels: [{ files: [`${folder}/right.png`, `${folder}/left.png`], background: "#000000" }, { files: ["prepared/van.png"], background: undefined }],
    })
    expect(warnings).toEqual(["W-BAN (whey, Banana / 1 kg): photo shows 2 kg"])
  })

  it.each([
    ["an empty SKU", { "Variant SKU": "" }, "Variant SKU is empty"],
    ["a price with a thousands comma", { "Variant Price EGP": "2,200" }, "Variant Price EGP must be a plain number"],
    ["a zero price", { "Variant Price EGP": "0" }, "Variant Price EGP must be between"],
    ["empty stock", { "Stock Quantity": "" }, "Stock Quantity must be a whole number"],
    ["an unknown health goal", { "Health Goal": "sleepy" }, "Health Goal is not one of"],
    ["an unknown status", { Status: "live" }, "Status must be draft or published"],
  ])("refuses %s and names the row", (_name, changes, message) => {
    const { problems } = planCatalog([HEADER, row(changes)], [listed()])
    expect(problems).toEqual([expect.stringMatching(new RegExp(`^Row 2 .*${message}`))])
  })

  it("refuses repeated SKUs, repeated options, a missing option value and rows that disagree", () => {
    const { problems } = planCatalog([HEADER, row(), row({ "Variant SKU": "w-van", Brand: "Other" }), row({ "Variant SKU": "W-3", "Variant Option 1 Value": "" })], [listed()])
    expect(problems).toEqual([
      "SKU W-VAN is used more than once",
      "Row 3 (whey): Brand differs from row 2",
      "whey: every row needs an option name and value",
      'whey: "vanilla / 1 kg" is listed more than once',
    ])
  })

  it("refuses a sheet without the expected columns", () => {
    expect(planCatalog([HEADER.slice(1), row().slice(1)], []).problems).toEqual(["The sheet has no column named Product Handle"])
  })

  it("warns about missing photos and photo entries the sheet does not have", () => {
    const { warnings } = planCatalog([HEADER, row(), row({ ...banana, "Product Handle": "bcaa" })], [listed({ variants: [{ sku: "OLD", photo: "x.png" }] }), listed({ handle: "gone" })])
    expect(warnings).toEqual(["W-VAN (whey, Vanilla / 1 kg): no photo of its own", "bcaa: no photo", "OLD: in the photo list but not in the sheet", "gone: in the photo list but not in the sheet"])
  })
})

describe("label image", () => {
  const block = (width: number, height: number, alpha: number) => sharp({ create: { width, height, channels: 4, background: { r: 255, g: 255, b: 255, alpha } } }).png().toBuffer()

  it("puts a see-through label on its background", async () => {
    const { channels } = await sharp(await joinOnBackground([await block(10, 10, 0)], "#ff0000")).stats()
    expect(channels.map((channel) => channel.mean)).toEqual([255, 0, 0])
  })
  it("places two photos side by side", async () => {
    const { width, height } = await sharp(await joinOnBackground([await block(10, 20, 1), await block(15, 12, 1)])).metadata()
    expect([width, height]).toEqual([25, 20])
  })
})
