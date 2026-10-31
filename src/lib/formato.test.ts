import { expect, test } from "bun:test";
import { aDecimal, fecha, toneladas, usd } from "./formato";

test("montos en USD con dos decimales y fechas DD/MM/AAAA", () => {
  expect(usd("2047.09")).toBe("USD 2.047,09");
  expect(usd(null)).toBe("—");
  expect(fecha("2026-05-15")).toBe("15/05/2026");
  expect(toneladas("2743.39")).toBe("2,74 t");
});

test("lo que se escribe con formato local llega al BFF con punto decimal", () => {
  expect(aDecimal("1.830,00")).toBe("1830.00");
  expect(aDecimal("2 743,39 kg")).toBe("2743.39");
  expect(aDecimal("42")).toBe("42");
  expect(aDecimal("")).toBeNull();
  expect(aDecimal("abc")).toBe("abc");
});
