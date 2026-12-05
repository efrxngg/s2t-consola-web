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
  expect(aDecimal("  ")).toBeNull();
  expect(aDecimal(null)).toBeNull();
  expect(aDecimal("1.830,5")).toBe("1830.5");
  expect(aDecimal("3,1")).toBe("3.1");
  expect(aDecimal("3100,5")).toBe("3100.5");
});

test("el punto sin coma es separador de miles si agrupa de a tres", () => {
  const miles: [string, string][] = [
    ["3.100", "3100"],
    ["3.100 kg", "3100"],
    ["12.345", "12345"],
    ["1.000.000", "1000000"],
  ];
  for (const [entrada, esperado] of miles) expect(aDecimal(entrada)).toBe(esperado);
  for (const decimal of ["3100", "1.5", "1830.5", "2743.39", "29500.00", "44.85", "0.125", "1830.500"]) {
    expect(aDecimal(decimal)).toBe(decimal);
  }
});

test("rechaza grupos mal formados en lugar de adivinar", () => {
  for (const malo of ["2.743.39", "1.830.5", "1.83,00", "1,830.00", "1,2,3", ",5", "5,"]) {
    expect(aDecimal(malo)).toBe(malo);
  }
});
