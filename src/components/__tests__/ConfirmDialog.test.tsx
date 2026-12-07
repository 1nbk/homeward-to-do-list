import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "@/components/ConfirmDialog";

/** A page with a button that opens the dialog, like the real callers. */
function Harness({
  onConfirm = () => {},
  onCancel = () => {},
  disableOpenerOnConfirm = false,
}: {
  onConfirm?: () => void;
  onCancel?: () => void;
  disableOpenerOnConfirm?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [disabled, setDisabled] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={disabled}>
        Open
      </button>
      <button type="button">Something else on the page</button>
      {open && (
        <ConfirmDialog
          title="Delete task?"
          message={'Are you sure you want to delete "Buy milk"? This can\'t be undone.'}
          confirmLabel="Delete"
          onConfirm={() => {
            onConfirm();
            if (disableOpenerOnConfirm) setDisabled(true);
            setOpen(false);
          }}
          onCancel={() => {
            onCancel();
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

async function openDialog(props: Parameters<typeof Harness>[0] = {}) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  const opener = screen.getByRole("button", { name: "Open" });
  await user.click(opener);
  return {
    user,
    opener,
    dialog: screen.getByRole("alertdialog"),
    cancel: screen.getByRole("button", { name: "Cancel" }),
    confirm: screen.getByRole("button", { name: "Delete" }),
  };
}

describe("ConfirmDialog", () => {
  it("is an alert dialog named by its title and described by its message", async () => {
    const { dialog } = await openDialog();

    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleName("Delete task?");
    expect(dialog).toHaveAccessibleDescription(
      'Are you sure you want to delete "Buy milk"? This can\'t be undone.',
    );
    expect(screen.getByRole("heading", { name: "Delete task?" })).toBeInTheDocument();
  });

  it("is not shown until it is opened", () => {
    render(<Harness />);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("puts focus on Cancel when it opens", async () => {
    const { cancel } = await openDialog();
    expect(cancel).toHaveFocus();
  });

  it("does not confirm when Enter is pressed straight away", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { user } = await openDialog({ onConfirm, onCancel });

    await user.keyboard("{Enter}");

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("confirms only from the confirm button", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { user, confirm } = await openDialog({ onConfirm, onCancel });

    await user.click(confirm);

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("cancels from the Cancel button", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { user, cancel } = await openDialog({ onConfirm, onCancel });

    await user.click(cancel);

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("cancels with Escape", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { user } = await openDialog({ onConfirm, onCancel });

    await user.keyboard("{Escape}");

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cancels with Escape even when focus is on the confirm button", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { user } = await openDialog({ onConfirm, onCancel });

    await user.tab();
    await user.keyboard("{Escape}");

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cancels when the backdrop is clicked", async () => {
    const onCancel = vi.fn();
    const { user } = await openDialog({ onCancel });

    await user.click(screen.getByTestId("dialog-backdrop"));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("returns focus to the opener after a backdrop click", async () => {
    const { user, opener } = await openDialog();

    await user.click(screen.getByTestId("dialog-backdrop"));

    expect(opener).toHaveFocus();
  });

  it("stops the backdrop press from moving focus to the page", async () => {
    await openDialog();

    // fireEvent returns false when the handler called preventDefault. A real
    // browser would otherwise finish the press by focusing <body>.
    const notPrevented = fireEvent.mouseDown(screen.getByTestId("dialog-backdrop"));

    expect(notPrevented).toBe(false);
  });

  it("stays open when the dialog itself is clicked", async () => {
    const onCancel = vi.fn();
    const { user, dialog } = await openDialog({ onCancel });

    await user.click(dialog);
    await user.click(screen.getByRole("heading", { name: "Delete task?" }));

    expect(onCancel).not.toHaveBeenCalled();
    expect(dialog).toBeInTheDocument();
  });

  it("keeps Tab inside the dialog", async () => {
    const { user, cancel, confirm } = await openDialog();

    await user.tab();
    expect(confirm).toHaveFocus();

    await user.tab();
    expect(cancel).toHaveFocus();

    await user.tab();
    expect(confirm).toHaveFocus();
  });

  it("keeps Shift+Tab inside the dialog", async () => {
    const { user, cancel, confirm } = await openDialog();

    await user.tab({ shift: true });
    expect(confirm).toHaveFocus();

    await user.tab({ shift: true });
    expect(cancel).toHaveFocus();
  });

  it("returns focus to the button that opened it after cancelling", async () => {
    const { user, opener, cancel } = await openDialog();
    await user.click(cancel);
    expect(opener).toHaveFocus();
  });

  it("returns focus to the opener after Escape", async () => {
    const { user, opener } = await openDialog();
    await user.keyboard("{Escape}");
    expect(opener).toHaveFocus();
  });

  it("returns focus to the opener after confirming, when it is still usable", async () => {
    const { user, opener, confirm } = await openDialog();
    await user.click(confirm);
    expect(opener).toHaveFocus();
  });

  it("does not try to focus an opener that has become disabled", async () => {
    const { user, opener, confirm } = await openDialog({ disableOpenerOnConfirm: true });
    await user.click(confirm);
    expect(opener).toBeDisabled();
    expect(opener).not.toHaveFocus();
  });

  it("stops the page behind from scrolling while open, then restores it", async () => {
    const { user, cancel } = await openDialog();
    expect(document.body.style.overflow).toBe("hidden");

    await user.click(cancel);
    expect(document.body.style.overflow).toBe("");
  });
});
