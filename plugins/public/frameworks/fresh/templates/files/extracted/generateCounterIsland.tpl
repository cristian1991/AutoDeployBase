import { useSignal } from "@preact/signals";
import { Button } from "../components/Button.tsx";

interface CounterProps {
  start: number;
}

export default function Counter(props: CounterProps) {
  const count = useSignal(props.start);

  return (
    <div class="flex items-center gap-4">
      <Button onClick={() => count.value -= 1}>-1</Button>
      <span class="text-2xl font-bold tabular-nums w-16 text-center">
        {count}
      </span>
      <Button onClick={() => count.value += 1}>+1</Button>
    </div>
  );
}
