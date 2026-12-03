import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../src/game/data/organisms", () => ({
  resolveOrganismImageUrl: vi.fn((url: string) =>
    url.startsWith("/") ? url : `/assets/${url}`,
  ),
}));

import { OrganismImageUpload } from "../../src/components/admin/OrganismImageUpload";

const mockFetch = vi.fn();

function uploadFile(file = new File(["img"], "fox.png", { type: "image/png" })) {
  const input = screen.getByLabelText("Upload organism image");
  fireEvent.change(input, { target: { files: [file] } });
  return file;
}

describe("OrganismImageUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders preview when imageUrl is set and hides upload controls when readOnly", () => {
    const { rerender } = render(
      <OrganismImageUpload profileId="p1" imageUrl="  " onChange={vi.fn()} />,
    );
    expect(screen.getByText("No image")).toBeTruthy();
    expect(screen.getByRole("button").textContent).toBe("Change image");

    rerender(
      <OrganismImageUpload
        profileId="p1"
        imageUrl=" /api/images/abc "
        readOnly
        onChange={vi.fn()}
      />,
    );
    const img = screen.getByAltText("Organism preview") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("/api/images/abc");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("uploads the selected file, disables the button while pending, and calls onChange", async () => {
    let resolveFetch!: (res: unknown) => void;
    mockFetch.mockReturnValueOnce(new Promise((r) => (resolveFetch = r)));
    const onChange = vi.fn();

    render(
      <OrganismImageUpload
        profileId="my profile"
        imageUrl=""
        onChange={onChange}
      />,
    );

    const file = uploadFile();
    const button = screen.getByRole("button") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe("Uploading…");

    resolveFetch({
      ok: true,
      status: 200,
      json: async () => ({ url: "/api/images/123" }),
    });

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith("/api/images/123");
      expect(button.disabled).toBe(false);
    });

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/images/my%20profile");
    expect(init.method).toBe("POST");
    expect((init.body as FormData).get("image")).toBe(file);
  });

  it("displays the server error message on 400/413 JSON responses", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ error: "Image must be at most 512 x 512 px" }),
    });
    const onChange = vi.fn();

    render(
      <OrganismImageUpload profileId="p1" imageUrl="" onChange={onChange} />,
    );
    uploadFile();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Image must be at most 512 x 512 px");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("falls back to a clear message on non-JSON 413 responses and network errors", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 413,
      json: async () => {
        throw new SyntaxError("Unexpected token <");
      },
    });
    const onChange = vi.fn();

    render(
      <OrganismImageUpload profileId="p1" imageUrl="" onChange={onChange} />,
    );
    uploadFile();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Image file is too large",
    );

    mockFetch.mockRejectedValueOnce(new Error("Network down"));
    uploadFile();

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Network down");
    });
    expect(onChange).not.toHaveBeenCalled();
  });
});