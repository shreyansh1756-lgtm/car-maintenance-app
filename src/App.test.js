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

beforeEach(() => localStorage.clear());

test("shows only the login form when logged out", () => {
  global.fetch = jest.fn();
  render(<App />);
  expect(screen.getByLabelText("Username")).toBeInTheDocument();
  expect(screen.queryByText("Select Vehicle")).not.toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test("logs in, then loads vehicles with the token", async () => {
  global.fetch = jest.fn(async (url) => ({
    ok: true,
    json: async () => (url.endsWith("/login") ? { token: "abc" } : [{ _id: "1", brand: "Honda", model: "City" }]),
  }));
  render(<App />);
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "asha" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "correct horse" } });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
  expect(await screen.findByText(/Honda City/)).toBeInTheDocument();
  expect(global.fetch.mock.calls[1][1].headers.Authorization).toBe("Bearer abc");
});

test("the demo opens without an account", async () => {
  global.fetch = jest.fn(async (url) => ({
    ok: true,
    json: async () => (url.endsWith("/demo") ? { token: "demo" } : [{ _id: "1", brand: "Honda", model: "City" }]),
  }));
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Try the demo" }));
  expect(await screen.findByText(/Honda City/)).toBeInTheDocument();
  expect(global.fetch.mock.calls[1][1].headers.Authorization).toBe("Bearer demo");
});

test("an expired login returns to the form", async () => {
  localStorage.setItem("token", "old");
  global.fetch = jest.fn(async () => ({ ok: false, status: 401, json: async () => ({ error: "Please log in" }) }));
  render(<App />);
  expect(await screen.findByLabelText("Username")).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Please log in");
  expect(localStorage.getItem("token")).toBeNull();
});

test("lists vehicles and shows the server's message when adding fails", async () => {
  localStorage.setItem("token", "abc");
  global.fetch = jest.fn(async (url, options) =>
    options.method === "POST"
      ? { ok: false, json: async () => ({ error: "Validation failed", details: { year: "Year is required" } }) }
      : { ok: true, json: async () => [{ _id: "1", brand: "Honda", model: "City", mileage: 10 }] }
  );
  render(<App />);
  expect(await screen.findByText(/Honda City/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add Vehicle" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Year is required");
});
