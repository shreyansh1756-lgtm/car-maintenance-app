import { render, screen, fireEvent } from "@testing-library/react";
import App from "./App";
import { calculateHealth, getDueStatus } from "./health";

jest.mock("react-chartjs-2", () => ({ Line: () => null }));
const today = new Date("2026-12-30");

test("an old service that was redone doesn't lower the health score", () => {
  const old = { service_type: "Oil Change", service_date: "2026-01-01" };
  const recent = { service_type: "oil change ", service_date: "2026-12-01" };
  expect(calculateHealth([old], today)).toBe(70);
  expect(calculateHealth([old, recent], today)).toBe(100);
});

test("brake checks last longer than other services", () => {
  expect(getDueStatus("2026-09-01", "Oil Change", today)).toContain("Overdue");
  expect(getDueStatus("2026-09-01", "brake check", today)).toContain("OK");
});

test("lists vehicles and shows the server's message when adding fails", async () => {
  global.fetch = jest.fn(async (url, options) =>
    options
      ? { ok: false, json: async () => ({ error: "Validation failed", details: { year: "Year is required" } }) }
      : { ok: true, json: async () => [{ _id: "1", brand: "Honda", model: "City", mileage: 10 }] }
  );
  render(<App />);
  expect(await screen.findByText(/Honda City/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add Vehicle" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Year is required");
});
