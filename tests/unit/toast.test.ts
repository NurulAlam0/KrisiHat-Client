import { describe, it } from "node:test";
import assert from "node:assert";
import React from "react";
import { renderToString } from "react-dom/server";
import { variantClasses, ToastProvider, useToast } from "../../src/components/ui/toast";
import { ConfirmDialog } from "../../src/components/ui/confirm-dialog";

void describe("toast variant mapping", () => {
  void it("maps success variant", () => {
    assert.ok(variantClasses.success.includes("bg-secondary-container"));
    assert.ok(variantClasses.success.includes("text-on-secondary-container"));
  });

  void it("maps error variant", () => {
    assert.ok(variantClasses.error.includes("bg-tertiary-container"));
    assert.ok(variantClasses.error.includes("text-on-tertiary-container"));
  });

  void it("maps info variant", () => {
    assert.ok(variantClasses.info.includes("bg-primary-container"));
    assert.ok(variantClasses.info.includes("text-on-primary-container"));
  });

  void it("covers all variants", () => {
    assert.deepStrictEqual(Object.keys(variantClasses), ["success", "error", "info"]);
  });
});

void describe("useToast outside provider", () => {
  function WithoutProvider() {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const _toast = useToast();
    return null;
  }

  void it("throws when used without ToastProvider", () => {
    assert.throws(() => renderToString(React.createElement(WithoutProvider)));
  });
});

void describe("ToastProvider renders", () => {
  void it("renders children and toast container", () => {
    const html = renderToString(
      React.createElement(
        ToastProvider,
        null,
        React.createElement("div", { id: "inner" }, "hello"),
      ),
    );
    assert.ok(html.includes("hello"));
    assert.ok(html.includes("Notifications"));
    assert.ok(html.includes("pointer-events-none"));
  });

  void it("provides useToast to children", () => {
    function Consumer() {
      const { toast, dismiss, toasts } = useToast();
      return React.createElement(
        "span",
        null,
        String(typeof toast === "function" && typeof dismiss === "function" && Array.isArray(toasts)),
      );
    }
    const html = renderToString(
      React.createElement(ToastProvider, null, React.createElement(Consumer)),
    );
    assert.ok(html.includes("true"));
  });
});

void describe("ConfirmDialog", () => {
  void it("returns null when open is false", () => {
    const html = renderToString(
      React.createElement(ConfirmDialog, {
        open: false,
        title: "Delete?",
        onConfirm: () => {},
        onCancel: () => {},
      }),
    );
    assert.strictEqual(html, "");
  });

  void it("renders dialog content when open is true", () => {
    const html = renderToString(
      React.createElement(ConfirmDialog, {
        open: true,
        title: "Delete batch?",
        description: "This cannot be undone.",
        confirmLabel: "Delete",
        cancelLabel: "Cancel",
        onConfirm: () => {},
        onCancel: () => {},
      }),
    );
    assert.ok(html.includes("Delete batch?"));
    assert.ok(html.includes("This cannot be undone."));
    assert.ok(html.includes("Delete"));
    assert.ok(html.includes("Cancel"));
    assert.ok(html.includes('role="dialog"'));
    assert.ok(html.includes("aria-modal"));
  });

  void it("renders destructive variant by default", () => {
    const html = renderToString(
      React.createElement(ConfirmDialog, {
        open: true,
        title: "Delete?",
        onConfirm: () => {},
        onCancel: () => {},
      }),
    );
    assert.ok(html.includes("bg-primary-container") || html.includes("variant"));
  });
});
