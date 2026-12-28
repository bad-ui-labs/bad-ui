import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useController, useForm } from 'react-hook-form';
import type { LitSlider } from '../lit';
import { Slider, useSliderEvents } from './slider';

const initial = 35;

function Direct({ controlled }: { controlled: boolean }): React.JSX.Element {
  const host = useRef<LitSlider>(null);
  const [value, setValue] = useState(initial);
  const [touched, setTouched] = useState(false);
  const [reject, setReject] = useState(false);

  useLayoutEffect((): void => {
    host.current!.value = initial;
  }, []);
  useSliderEvents(
    host,
    (next): void => {
      if (controlled && reject) {
        // The element commits before notifying React. Restore the accepted value silently.
        host.current!.value = value;

        return;
      }
      setValue(next);
    },
    (): void => setTouched(true),
  );

  function write(n: number): void {
    // React skips equal prop writes, even when reset needs to cancel a launch.
    if (!controlled || host.current!.value === n) host.current!.value = n;
    setValue(n);
  }

  return (
    <section>
      <h2>Direct JSX · {controlled ? 'controlled' : 'uncontrolled'}</h2>
      <lit-slider ref={host} value={controlled ? value : undefined} />
      <output>
        {value} · {touched ? 'touched' : 'untouched'}
      </output>
      <div className="actions">
        <button onClick={(): void => write(75)}>Write 75</button>
        <button
          onClick={(): void => {
            write(initial);
            setTouched(false);
          }}
        >
          Reset
        </button>
        {controlled && (
          <label>
            <input
              type="checkbox"
              checked={reject}
              onChange={(event): void => setReject(event.target.checked)}
            />
            Reject changes
          </label>
        )}
      </div>
    </section>
  );
}

function Form(): React.JSX.Element {
  const [disabled, setDisabled] = useState(false);
  const [submitted, setSubmitted] = useState('');
  const { control, handleSubmit, setValue, reset } = useForm({
    defaultValues: { score: initial },
    mode: 'onChange',
  });
  const { field, fieldState } = useController({
    control,
    name: 'score',
    disabled,
    rules: { min: { value: 60, message: 'Minimum score is 60' } },
  });
  const [writeVersion, setWriteVersion] = useState(0);

  function writeScore(score: number): void {
    setValue('score', score, { shouldValidate: true });
    setWriteVersion((n): number => n + 1);
  }

  return (
    <form onSubmit={handleSubmit((data): void => setSubmitted(String(data.score ?? 'omitted')))}>
      <h2>React Hook Form · typed wrapper</h2>
      <Slider {...field} writeVersion={writeVersion} />
      <output>
        {field.value} · {fieldState.isTouched ? 'touched' : 'untouched'}
      </output>
      {fieldState.error && <p role="alert">{fieldState.error.message}</p>}
      <div className="actions">
        <button type="button" onClick={(): void => setDisabled(!disabled)}>
          {disabled ? 'Enable' : 'Disable'}
        </button>
        <button type="button" onClick={(): void => writeScore(75)}>
          Write 75
        </button>
        <button
          type="button"
          onClick={(): void => {
            reset();
            setWriteVersion((n): number => n + 1);
            setSubmitted('');
          }}
        >
          Reset
        </button>
        <button>Submit</button>
      </div>
      <p role="status">Submitted · {submitted}</p>
    </form>
  );
}

export function App({ ready }: { ready?: () => void }): React.JSX.Element {
  useEffect((): void => {
    ready?.();
  }, [ready]);

  return (
    <>
      <h1>Slingshot Slider · React</h1>
      <p>
        Tab out to mark a field touched. Only landing updates the model. React Hook Form requires at
        least 60.
      </p>
      <div className="demo-grid">
        <Direct controlled />
        <Direct controlled={false} />
        <Form />
      </div>
    </>
  );
}
