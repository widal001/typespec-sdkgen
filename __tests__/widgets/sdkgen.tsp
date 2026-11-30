// The SDK program over Widgets: import the spec and SdkGen, then add settings with
// augment decorators, as a real SDK's `sdkgen.tsp` does.
import "./main.tsp";
import "../../packages/sdkgen/lib/main.tsp";

// Reusable route interfaces; the concrete routes are in `Widgets.Api`.
@@SdkGen.exclude(Widgets.Routes);

@@SdkGen.exclude(Widgets.Models.WidgetBase.internalNote);

@@SdkGen.extensible(Widgets.Models.WidgetBase);

// `null` reads as unset: on a property whose type has defaults (pagination), and on one
// whose type has its own null-to-unset properties (schedule).
@@SdkGen.nullOnOptionalProps(Widgets.Models.WidgetSearch, "drop");
@@SdkGen.nullOnOptionalProps(Widgets.Fields.Schedule, "drop");
