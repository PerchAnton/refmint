import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { AutoForm } from "@autoform/react/react-hook-form";
import { ZodProvider } from "@autoform/zod";
import { useController } from "react-hook-form";
import { schema } from "../shared/reference.mjs";
import { Result, useLookup } from "../shared/react-lookup";
function ReferenceField({ id, inputProps, error }) {
  const { field } = useController({ name: id });
  return (
    <input
      {...inputProps}
      {...field}
      id={id}
      value={field.value ?? ""}
      aria-invalid={!!error}
    />
  );
}
const Wrapper = ({ children }) => <div>{children}</div>;
const uiComponents = {
  Form: (props) => <form {...props} noValidate />,
  FieldWrapper: ({ children, error, id }) => (
    <div className="reference-field">
      <label htmlFor={id}>Order reference</label>
      {children}
      {error && <p role="alert">{error}</p>}
    </div>
  ),
  ErrorMessage: ({ error }) => <p role="alert">{error}</p>,
  SubmitButton: () => <button type="submit">Submit reference</button>,
  ObjectWrapper: Wrapper,
  ArrayWrapper: Wrapper,
  ArrayElementWrapper: Wrapper,
};
const provider = new ZodProvider(schema);
function App() {
  const lookup = useLookup();
  const [epoch, setEpoch] = useState(0);
  return (
    <>
      <div onInput={lookup.invalidate}>
        <AutoForm
          key={epoch}
          schema={provider}
          uiComponents={uiComponents}
          formComponents={{ string: ReferenceField }}
          defaultValues={{ reference: "" }}
          withSubmit
          onSubmit={(values) => lookup.submit(values.reference)}
        />
      </div>
      <button
        onClick={() => {
          setEpoch(epoch + 1);
          lookup.invalidate();
        }}
      >
        Reset
      </button>
      <Result value={lookup.result} />
    </>
  );
}
createRoot(document.getElementById("app")).render(<App />);
