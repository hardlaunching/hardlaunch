// DialKit's live controls, for tuning in development only. Components call
// `useDialKit` from here instead of from "dialkit": in development it's the
// real hook, feeding the panel (DevDials.tsx); in production it just returns
// each control's default, so the build leaves DialKit out entirely.
import { useDialKit as useLiveDialKit } from "dialkit";

// Off: a second after it loads, the panel takes a picture of the whole page for
// its own use, which freezes the page for seconds in the middle of the intro.
// Set to true to tune with it, in development.
const ENABLED: boolean = false;
export const DIALS = ENABLED && process.env.NODE_ENV !== "production";

type Config = Record<string, unknown>;

// What useDialKit would return untouched: slider tuples give their first
// entry, folders recurse, controls with a `default` give it, selects their first
// option, and anything else (numbers, strings, actions) is returned as is.
function defaults(config: Config): Config {
  const out: Config = {};
  for (const [key, value] of Object.entries(config)) {
    if (key === "_collapsed") continue;
    if (Array.isArray(value)) out[key] = value[0];
    else if (value && typeof value === "object") {
      const control = value as { type?: string; default?: unknown; options?: (string | { value: string })[] };
      if (!control.type) out[key] = defaults(value as Config);
      else if ("default" in control) out[key] = control.default;
      else if (control.type === "select" && control.options?.length) {
        const first = control.options[0];
        out[key] = typeof first === "string" ? first : first.value;
      } else out[key] = value;
    } else out[key] = value;
  }
  return out;
}

const useDefaults = ((_name: string, config: Config) => defaults(config)) as unknown as typeof useLiveDialKit;

export const useDialKit: typeof useLiveDialKit = DIALS ? useLiveDialKit : useDefaults;
