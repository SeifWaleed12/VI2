import { useEffect } from "react";
import { useUnseen } from "../use-unseen";

const mockSetUnseen = jest.fn();
jest.mock("react", () => ({
  useEffect: jest.fn(),
  useState: (initial: unknown) => [initial, mockSetUnseen],
}));
const disconnect = jest.fn();
let report: (entries: { isIntersecting: boolean }[]) => void;
const oldIntersection = globalThis.IntersectionObserver;
beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(globalThis, {
    IntersectionObserver: class {
      constructor(callback: typeof report) { report = callback; }
      observe() {}
      disconnect = disconnect;
    },
  });
});
afterEach(() => { Object.assign(globalThis, { IntersectionObserver: oldIntersection }); });

it("waits while the element is off screen, then stays seen for good", () => {
  // Finished until measured, so the count is right without scripts.
  expect(useUnseen({ current: {} as Element })).toBe(false);
  jest.mocked(useEffect).mock.calls[0][0]();
  report([{ isIntersecting: false }]);
  expect(mockSetUnseen).toHaveBeenLastCalledWith(true);
  expect(disconnect).not.toHaveBeenCalled();
  report([{ isIntersecting: true }]);
  expect(mockSetUnseen).toHaveBeenLastCalledWith(false);
  expect(disconnect).toHaveBeenCalledTimes(1);
});
