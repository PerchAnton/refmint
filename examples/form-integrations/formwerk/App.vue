<script setup>
import { onUnmounted, ref } from "vue";
import { useForm } from "@formwerk/core";
import { schema } from "../shared/reference.mjs";
import { latestLookup } from "../shared/latest-lookup.mjs";
import ReferenceField from "./ReferenceField.vue";
const result = ref(null);
const lookup = latestLookup((value) => {
  result.value = value;
});
onUnmounted(lookup.dispose);

const { handleSubmit, reset } = useForm({
  schema,
  initialValues: { reference: "" },
});
const submit = handleSubmit((data) => lookup.submit(data.toObject().reference));
</script>
<template>
  <form @submit="submit" @input="lookup.invalidate()" novalidate>
    <div class="reference-field"><ReferenceField /></div>
    <button type="submit">Submit reference</button>
    <button
      type="button"
      @click="
        reset();
        lookup.invalidate();
      "
    >
      Reset
    </button>
  </form>
  <output data-testid="result">{{
    result?.ok ? result.canonical : result?.error
  }}</output>
</template>
