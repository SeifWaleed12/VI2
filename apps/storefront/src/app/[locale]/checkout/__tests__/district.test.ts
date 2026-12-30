import { districtIdFor } from "../checkout-details";

const districts = [{ id: "d_1", name: "Maadi", name_ar: "المعادي" }, { id: "d_2", name: "Degla - Maadi", name_ar: "دجلة - المعادي" }];

it("finds the district by its full name in either language, and leaves other text without one", () => {
  expect(districtIdFor(" maadi ", districts)).toBe("d_1");
  expect(districtIdFor("دجلة - المعادي", districts)).toBe("d_2");
  expect(districtIdFor("Degla", districts)).toBeUndefined();
  expect(districtIdFor("", districts)).toBeUndefined();
});
