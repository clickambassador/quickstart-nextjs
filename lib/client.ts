import "server-only"; // a build error if this file is ever imported into the browser bundle
import { ClickAmbassador } from "@clickambassador/sdk";

/** The SDK client. Reads CLICKAMBASSADOR_API_KEY (and CLICKAMBASSADOR_BASE_URL) from the server's environment. */
export const clickambassador = () => new ClickAmbassador();
