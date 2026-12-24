import { render, screen } from "@testing-library/react";
import { useSelector } from "react-redux";
import { vi } from "vitest";
import AuthRouter from "./AuthRouter";

vi.mock("react-redux", () => ({ useSelector: vi.fn() }));
vi.mock("@components/pages/PageLogin", () => ({ default: () => <div>Login</div> }));
vi.mock("@components/pages/PageRouter", () => ({ default: () => <div>Panel page</div> }));
vi.mock("@core/BugLoading", () => ({ default: () => <div>Loading</div> }));
vi.mock("@data/PanelListHandler", () => ({ default: () => <div>Panel subscription</div> }));
vi.mock("@data/SettingsHandler", () => ({ default: () => <div>Settings subscription</div> }));

const setAuthState = (enabled, user) =>
    vi.mocked(useSelector).mockImplementation((select) =>
        select({ strategies: { status: "success", data: [{ enabled }] }, user })
    );

test("mounts private subscriptions after login and unmounts them on logout", () => {
    setAuthState(true, { status: "failure", data: null });
    const { rerender } = render(<AuthRouter />);
    expect(screen.getByText("Login")).toBeTruthy();
    expect(screen.queryByText("Panel subscription")).toBeNull();
    expect(screen.queryByText("Settings subscription")).toBeNull();

    setAuthState(true, { status: "success", data: { id: "operator", enabled: true } });
    rerender(<AuthRouter />);
    expect(screen.getByText("Panel subscription")).toBeTruthy();
    expect(screen.getByText("Settings subscription")).toBeTruthy();

    setAuthState(true, { status: "failure", data: null });
    rerender(<AuthRouter />);
    expect(screen.getByText("Login")).toBeTruthy();
    expect(screen.queryByText("Panel subscription")).toBeNull();
    expect(screen.queryByText("Settings subscription")).toBeNull();
});

test("mounts private subscriptions without a user when login is intentionally disabled", () => {
    setAuthState(false, { status: "idle", data: null });
    render(<AuthRouter />);
    expect(screen.getByText("Panel subscription")).toBeTruthy();
    expect(screen.getByText("Settings subscription")).toBeTruthy();
});
