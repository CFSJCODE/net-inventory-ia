import { describe, expect, it } from "vitest";
import { sensorMessage, sensorState } from "./sensor-state";

describe("sensorState", () => {
  it("sem leitura fica IDLE", () => {
    expect(sensorState(null, 60)).toBe("IDLE");
    expect(sensorState(undefined)).toBe("IDLE");
    expect(sensorState(Number.NaN, 60)).toBe("IDLE");
  });

  it("sem limite conhecido, qualquer leitura é READING", () => {
    expect(sensorState(99)).toBe("READING");
    expect(sensorState(99, 0)).toBe("READING");
  });

  it("aplica 80% do limite para ALERT e o limite para CRITICAL", () => {
    expect(sensorState(47, 60)).toBe("READING");
    expect(sensorState(48, 60)).toBe("ALERT");
    expect(sensorState(59.9, 60)).toBe("ALERT");
    expect(sensorState(60, 60)).toBe("CRITICAL");
    expect(sensorState(72, 60)).toBe("CRITICAL");
  });
});

describe("sensorMessage", () => {
  it("descreve o estado em texto, não só em cor", () => {
    expect(sensorMessage("IDLE", { label: "Temperatura" })).toBe("Aguardando leitura");
    expect(sensorMessage("ALERT", { label: "Temperatura", value: 50, unit: "°C", limit: 60 })).toBe("Temperatura acima de 48 °C");
    expect(sensorMessage("CRITICAL", { label: "Temperatura", value: 62, unit: "°C", limit: 60 })).toBe(
      "Temperatura crítica: 62 °C (limite 60 °C) — ação imediata",
    );
  });
});
