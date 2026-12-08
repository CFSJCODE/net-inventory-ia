import { describe, expect, it } from "vitest";
import { DEFAULT_DEVICE_PAGE_SIZE, MAX_DEVICE_PAGE_SIZE, parseDevicePagination } from "./list";

const parse = (qs: string) => parseDevicePagination(new URLSearchParams(qs));

describe("parseDevicePagination", () => {
  it("sem parâmetros mantém o modo legado (lista completa)", () => {
    expect(parse("")).toBeNull();
    expect(parse("foo=1")).toBeNull();
  });

  it("aceita page e pageSize válidos", () => {
    expect(parse("page=3&pageSize=25")).toEqual({ page: 3, pageSize: 25 });
  });

  it("preenche o que faltar com os padrões", () => {
    expect(parse("page=2")).toEqual({ page: 2, pageSize: DEFAULT_DEVICE_PAGE_SIZE });
    expect(parse("pageSize=10")).toEqual({ page: 1, pageSize: 10 });
  });

  it.each(["page=0", "page=-1", "page=1.5", "page=abc", "page="])("rejeita page inválido (%s)", (qs) => {
    expect(parse(qs)).toHaveProperty("error");
  });

  it.each(["pageSize=0", `pageSize=${MAX_DEVICE_PAGE_SIZE + 1}`, "pageSize=2.5", "pageSize=x"])(
    "rejeita pageSize inválido (%s)",
    (qs) => {
      expect(parse(qs)).toHaveProperty("error");
    },
  );

  it("aceita o pageSize máximo", () => {
    expect(parse(`pageSize=${MAX_DEVICE_PAGE_SIZE}`)).toEqual({ page: 1, pageSize: MAX_DEVICE_PAGE_SIZE });
  });
});
