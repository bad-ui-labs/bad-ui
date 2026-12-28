export function checkTypes(): React.JSX.Element {
  // @ts-expect-error NFR-001. The slider accepts a number.
  return <lit-slider value="35" />;
}
