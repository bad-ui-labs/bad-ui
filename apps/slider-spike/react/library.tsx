import '../../../libs/components/src/slingshot-slider/index';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

function ReactTrial(): React.JSX.Element {
  const [value, setValue] = useState(50);
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState('');

  return (
    <form
      aria-label="React"
      onReset={(): void => {
        setValue(50);
        setTouched(false);
      }}
      onSubmit={(event): void => {
        event.preventDefault();
        setResult(value >= 60 ? String(value) : 'Blocked');
      }}
    >
      <bad-slingshot-slider
        name="score"
        aria-label="React score"
        ref={(host) => {
          if (!host) return;
          const commit = (): void => setValue(host.value);
          const touch = (): void => setTouched(true);

          host.addEventListener('change', commit);
          host.addEventListener('focus-exit', touch);

          return (): void => {
            host.removeEventListener('change', commit);
            host.removeEventListener('focus-exit', touch);
          };
        }}
      />
      <p>
        {value} · {touched ? 'touched' : 'fresh'}
      </p>
      <button type="reset">Reset model</button>
      <button>Submit</button>
      <output>{result}</output>
    </form>
  );
}

createRoot(document.querySelector('main')!).render(<ReactTrial />);
