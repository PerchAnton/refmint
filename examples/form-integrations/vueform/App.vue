<script setup>
import { onUnmounted, ref } from "vue";
import { Validator } from "@vueform/vueform";
import { referenceError } from "../shared/reference.mjs";
import { latestLookup } from "../shared/latest-lookup.mjs";
const result = ref(null);
const lookup = latestLookup((value) => {
  result.value = value;
});
onUnmounted(lookup.dispose);

class ReferenceRule extends Validator {
  get msg() {
    return referenceError(this.element$.value) || "Check the reference.";
  }
  check(value) {
    return !referenceError(value);
  }
}
function send(_formData, form$) {
  return lookup.submit(form$.data.reference);
}
</script>
<template>
  <div @input="lookup.invalidate()">
    <Vueform :endpoint="send" validate-on="submit">
      <TextElement
        name="reference"
        label="Order reference"
        :rules="['required', ReferenceRule]"
      />
      <ButtonElement
        name="submit"
        button-label="Submit reference"
        :submits="true"
      />
    </Vueform>
  </div>
  <output data-testid="result">{{
    result?.ok ? result.canonical : result?.error
  }}</output>
</template>
