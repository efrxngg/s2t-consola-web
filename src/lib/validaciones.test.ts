import { describe, expect, test } from "bun:test";
import {
  edadEn,
  esAnioVehiculo,
  esCedulaEcuatoriana,
  esClaveValida,
  esFechaReal,
  esIdentificacionTributaria,
  esNombrePersona,
  esNumeroContenedor,
  esPlaca,
  esRucEcuatoriano,
  esTelefono,
  esVin,
  normalizarTexto,
  sumarDias,
  tieneLetras,
} from "./validaciones";

describe("esFechaReal", () => {
  test("acepta fechas del calendario, incluido el 29 de febrero bisiesto", () => {
    expect(esFechaReal("2026-12-05")).toBe(true);
    expect(esFechaReal("2028-02-29")).toBe(true);
  });
  test("rechaza días y meses inexistentes o formatos distintos", () => {
    expect(esFechaReal("2026-02-31")).toBe(false);
    expect(esFechaReal("2027-02-29")).toBe(false);
    expect(esFechaReal("2026-13-01")).toBe(false);
    expect(esFechaReal("2026-00-10")).toBe(false);
    expect(esFechaReal("05/12/2026")).toBe(false);
    expect(esFechaReal("")).toBe(false);
  });
});

describe("esCedulaEcuatoriana", () => {
  test("acepta cédulas con provincia, tercer dígito y verificador correctos", () => {
    expect(esCedulaEcuatoriana("0400791281")).toBe(true);
  });
  test("rechaza verificador, provincia, tercer dígito y largo inválidos", () => {
    expect(esCedulaEcuatoriana("1712345678")).toBe(false);
    expect(esCedulaEcuatoriana("0400791282")).toBe(false);
    expect(esCedulaEcuatoriana("9900791281")).toBe(false);
    expect(esCedulaEcuatoriana("0460791281")).toBe(false);
    expect(esCedulaEcuatoriana("040079128")).toBe(false);
    expect(esCedulaEcuatoriana("04007912a1")).toBe(false);
  });
});

describe("esRucEcuatoriano", () => {
  test("persona natural: cédula válida más establecimiento", () => {
    expect(esRucEcuatoriano("0400791281001")).toBe(true);
    expect(esRucEcuatoriano("1712345678001")).toBe(false);
  });
  test("pública (6) y privada (9) solo validan la estructura", () => {
    expect(esRucEcuatoriano("1760001550001")).toBe(true);
    expect(esRucEcuatoriano("0992339411001")).toBe(true);
  });
  test("rechaza establecimiento 000, provincia, tercer dígito y largo inválidos", () => {
    expect(esRucEcuatoriano("0400791281000")).toBe(false);
    expect(esRucEcuatoriano("9992339411001")).toBe(false);
    expect(esRucEcuatoriano("0972339411001")).toBe(false);
    expect(esRucEcuatoriano("040079128100")).toBe(false);
  });
});

describe("esIdentificacionTributaria", () => {
  test("acepta RUC y cédula ecuatorianos válidos", () => {
    expect(esIdentificacionTributaria("0992339411001")).toBe(true);
    expect(esIdentificacionTributaria("0400791281")).toBe(true);
  });
  test("exige validez cuando parece un RUC o una cédula ecuatoriana", () => {
    expect(esIdentificacionTributaria("0400791281000")).toBe(false);
    expect(esIdentificacionTributaria("1712345678")).toBe(false);
  });
  test("acepta identificaciones extranjeras de 5 a 20 caracteres", () => {
    expect(esIdentificacionTributaria("900123456-7")).toBe(true);
    expect(esIdentificacionTributaria("NIT-12345")).toBe(true);
    expect(esIdentificacionTributaria("8000000000")).toBe(true);
  });
  test("rechaza largo y caracteres inválidos", () => {
    expect(esIdentificacionTributaria("1234")).toBe(false);
    expect(esIdentificacionTributaria("A".repeat(21))).toBe(false);
    expect(esIdentificacionTributaria("AB 12345")).toBe(false);
    expect(esIdentificacionTributaria("AB_12345")).toBe(false);
  });
});

describe("esTelefono", () => {
  test("acepta formatos habituales", () => {
    expect(esTelefono("0991234567")).toBe(true);
    expect(esTelefono("+593 99 123 4567")).toBe(true);
    expect(esTelefono("(02) 245-6789")).toBe(true);
  });
  test("rechaza letras, más fuera del inicio y cantidad de dígitos", () => {
    expect(esTelefono("099abc4567")).toBe(false);
    expect(esTelefono("099+1234567")).toBe(false);
    expect(esTelefono("123456")).toBe(false);
    expect(esTelefono("1234567890123456")).toBe(false);
    expect(esTelefono("")).toBe(false);
  });
});

describe("esNombrePersona y tieneLetras", () => {
  test("nombres con tildes y ñ", () => {
    expect(esNombrePersona("María Núñez")).toBe(true);
    expect(esNombrePersona("Li")).toBe(true);
  });
  test("rechaza dígitos y menos de dos letras", () => {
    expect(esNombrePersona("Juan 2")).toBe(false);
    expect(esNombrePersona("A")).toBe(false);
    expect(esNombrePersona("12")).toBe(false);
    expect(esNombrePersona("")).toBe(false);
  });
  test("tieneLetras pide al menos una letra", () => {
    expect(tieneLetras("Quito 2")).toBe(true);
    expect(tieneLetras("Ñ")).toBe(true);
    expect(tieneLetras("1234 - 5")).toBe(false);
    expect(tieneLetras("")).toBe(false);
  });
});

describe("esPlaca", () => {
  test("Ecuador por defecto o por nombre, sin importar mayúsculas ni tildes", () => {
    expect(esPlaca("ABC-1234", "")).toBe(true);
    expect(esPlaca("abc123", undefined)).toBe(true);
    expect(esPlaca("PBA-123", "ECUADOR")).toBe(true);
    expect(esPlaca("PBA-1234", "ecuador")).toBe(true);
  });
  test("rechaza formatos nacionales inválidos", () => {
    expect(esPlaca("CR0208", "Ecuador")).toBe(true);
    expect(esPlaca("A-1234", "Ecuador")).toBe(false);
    expect(esPlaca("ABCD-123", "")).toBe(false);
    expect(esPlaca("ABC-12", "")).toBe(false);
    expect(esPlaca("ABC-12345", "")).toBe(false);
  });
  test("otro país: 4 a 10 caracteres con al menos un dígito", () => {
    expect(esPlaca("ABC123", "Colombia")).toBe(true);
    expect(esPlaca("A1-B2", "Perú")).toBe(true);
    expect(esPlaca("ABCDEF", "Colombia")).toBe(false);
    expect(esPlaca("A1", "Colombia")).toBe(false);
    expect(esPlaca("ABC 123", "Colombia")).toBe(false);
  });
});

describe("esAnioVehiculo", () => {
  const siguiente = new Date().getFullYear() + 1;
  test("entre 1950 y el año actual más uno", () => {
    expect(esAnioVehiculo("1950")).toBe(true);
    expect(esAnioVehiculo("2015")).toBe(true);
    expect(esAnioVehiculo(String(siguiente))).toBe(true);
  });
  test("rechaza fuera de rango y formatos no enteros", () => {
    expect(esAnioVehiculo("1949")).toBe(false);
    expect(esAnioVehiculo(String(siguiente + 1))).toBe(false);
    expect(esAnioVehiculo("20")).toBe(false);
    expect(esAnioVehiculo("2015.5")).toBe(false);
    expect(esAnioVehiculo("")).toBe(false);
  });
});

describe("esVin", () => {
  test("17 caracteres sin I, O ni Q", () => {
    expect(esVin("1HGCM82633A004352")).toBe(true);
  });
  test("rechaza largo, letras prohibidas y minúsculas", () => {
    expect(esVin("1HGCM82633A00435")).toBe(false);
    expect(esVin("1HGCM82633A0043521")).toBe(false);
    expect(esVin("1HGCM82633A00435I")).toBe(false);
    expect(esVin("1HGCM82633A00435O")).toBe(false);
    expect(esVin("1HGCM82633A00435Q")).toBe(false);
    expect(esVin("1hgcm82633a004352")).toBe(false);
  });
});

describe("esNumeroContenedor", () => {
  test("ISO 6346: tres letras, U/J/Z y siete dígitos", () => {
    expect(esNumeroContenedor("MSKU1234567")).toBe(true);
    expect(esNumeroContenedor("TEMJ7654321")).toBe(true);
  });
  test("rechaza categoría, largo y minúsculas", () => {
    expect(esNumeroContenedor("MSKA1234567")).toBe(false);
    expect(esNumeroContenedor("MSKU123456")).toBe(false);
    expect(esNumeroContenedor("MSKU12345678")).toBe(false);
    expect(esNumeroContenedor("msku1234567")).toBe(false);
  });
});

describe("edadEn", () => {
  test("cuenta años cumplidos", () => {
    expect(edadEn("2000-06-15", "2026-06-14")).toBe(25);
    expect(edadEn("2000-06-15", "2026-06-15")).toBe(26);
    expect(edadEn("2000-06-15", "2026-12-31")).toBe(26);
    expect(edadEn("2008-12-05", "2026-12-05")).toBe(18);
  });
});

describe("sumarDias y normalizarTexto", () => {
  test("suma días atravesando meses y años", () => {
    expect(sumarDias("2026-12-05", 365)).toBe("2027-12-05");
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
  });
  test("normaliza mayúsculas, tildes y espacios", () => {
    expect(normalizarTexto("  Ibarra  ")).toBe(normalizarTexto("IBARRA"));
    expect(normalizarTexto("Cúcuta")).toBe("cucuta");
    expect(normalizarTexto("Santo  Domingo")).toBe("santo domingo");
  });
});

describe("esClaveValida", () => {
  test("pide 8 a 100 caracteres con una letra y un número", () => {
    expect(esClaveValida("Transporte2026")).toBe(true);
    expect(esClaveValida("contraseña1")).toBe(true);
    expect(esClaveValida("corta1")).toBe(false);
    expect(esClaveValida("sinnumeros")).toBe(false);
    expect(esClaveValida("1234567890")).toBe(false);
    expect(esClaveValida(`a1${"x".repeat(99)}`)).toBe(false);
  });
});
