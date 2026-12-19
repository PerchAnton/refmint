import Jedison from "jedison";
import { orderReferenceConstraint } from "./constraint.mjs";
import { latestLookup } from "../shared/latest-lookup.mjs";

// Tie the editor and its pending request to this form's DOM lifetime.
class OrderReference extends HTMLElement {
  connectedCallback() {
    const form = this.closest("form");
    this.innerHTML = `
      <div class="reference-field"></div>
      <button>Submit reference</button>
      <output data-testid="result"></output>`;
    const output = this.querySelector("output");
    const lookup = latestLookup((result) => {
      output.textContent = result?.ok ? result.canonical : (result?.error ?? "");
    });
    const editor = new Jedison.Create({
      container: this.querySelector(".reference-field"),
      theme: new Jedison.Theme(),
      data: "",
      showErrors: "always",
      schema: { type: "string", title: "Order reference", "order-reference": true },
      constraints: { "order-reference": orderReferenceConstraint },
    });
    const submit = (event) => {
      event.preventDefault();
      if (!editor.getErrors().length) lookup.submit(editor.getValue());
    };
    form.addEventListener("submit", submit);
    this.addEventListener("input", lookup.invalidate);
    editor.on("change", lookup.invalidate);
    this.cleanup = () => {
      lookup.dispose();
      form.removeEventListener("submit", submit);
      this.removeEventListener("input", lookup.invalidate);
      editor.off("change", lookup.invalidate);
      editor.destroy();
    };
  }

  disconnectedCallback() {
    this.cleanup();
    this.cleanup = null;
  }
}

customElements.define("order-reference", OrderReference);
document.querySelector("#app").innerHTML =
  "<form novalidate><order-reference></order-reference></form>";
