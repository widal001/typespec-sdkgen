// Widgets: a small versioned API the tests generate from. It uses each construct the
// emitters support at least once, so the conformance suites can check them on real
// output. `sdkgen.tsp` is the SDK program over it.
import "@typespec/http";
import "@typespec/versioning";

using TypeSpec.Http;
using TypeSpec.Versioning;

/** A catalog of widgets. */
@service(#{ title: "Widgets" })
@versioned(Versions)
namespace Widgets;

enum Versions {
  v1: "1.0.0",
  v2: "2.0.0",
  v3: "3.0.0",
}

namespace Types {
  /** A UUID. */
  @format("uuid")
  @example("30a12e5e-5940-4c08-921c-17a8960fcf4b")
  scalar uuid extends string;

  /** A calendar date, in ISO 8601 format YYYY-MM-DD. */
  scalar isoDate extends plainDate;

  /** A time on a clock, without a timezone, in ISO 8601 format HH:mm:ss. */
  scalar isoTime extends plainTime;

  /** A decimal number encoded as a string. */
  @pattern("^-?[0-9]+\\.?[0-9]*$", "Must be a valid decimal number represented as a string")
  @example("100")
  @example("100.5")
  @example("-100.5")
  scalar decimalString extends string;
}

namespace Fields {
  /** An amount of money in a currency. */
  @example(#{ amount: "10.50", currency: "USD" })
  @example(#{ amount: "-5", currency: "EUR" })
  model Price {
    amount: Types.decimalString;
    currency: string;
  }

  enum CustomFieldType {
    string,
    number,
    boolean,
    object,
    array,
  }

  /** A field a publisher adds to a widget. */
  model CustomField {
    name: string;
    fieldType: CustomFieldType;
    value: unknown;
    description?: string;
  }

  /** An identifier in some registry. */
  @added(Versions.v1)
  model IdentifierT<Id extends string = string, Code extends string = string> {
    registry?: {
      code?: Code;
      url?: url;
    };
    id: Id;
  }

  @discriminator("kind")
  model EventBase {
    kind: string;
    name: string;
  }

  model OneDay extends EventBase {
    kind: "oneDay";
    on: Types.isoDate;
  }

  model Span extends EventBase {
    kind: "span";
    from: Types.isoDate;
    to: Types.isoDate;
  }

  union Event {
    oneDay: OneDay,
    span: Span,
  }

  model Schedule {
    opensAt: Types.isoTime;
    closesAt?: Types.isoTime;
  }

  model DateFilter {
    operator: "gt" | "lt";
    value: Types.isoDate | utcDateTime;
  }

  model Part {
    name: string;
    subparts?: Part[];
  }
}

namespace Models {
  enum WidgetStatusOptions {
    draft,
    active,
    retired,
  }

  model StatusT<T> {
    value: T;
    customValue?: string;
  }

  model WidgetStatus is StatusT<WidgetStatusOptions>;

  enum Size {
    small: 1,
    large: 2,
  }

  @added(Versions.v2)
  model SkuId is Fields.IdentifierT<string, "sku:us">;

  @added(Versions.v2)
  model WidgetIds {
    `sku:us`?: SkuId;
    otherIds?: Record<Fields.IdentifierT>;
  }

  model WidgetBase {
    id: Types.uuid;
    name: string;
    description?: string;
    status: WidgetStatus;
    size?: Size;
    price?: Fields.Price;

    @renamedFrom(Versions.v3, "colour")
    color?: string;

    @typeChangedFrom(Versions.v2, int32)
    weight?: float64;

    @removed(Versions.v3)
    legacyCode?: string;

    @added(Versions.v2)
    ids?: WidgetIds;

    parts?: Fields.Part[];
    schedule?: Fields.Schedule;
    keyDates?: Fields.Event[];
    internalNote?: string;
    customFields?: Record<Fields.CustomField>;
    createdAt: utcDateTime;
    lastModifiedAt: utcDateTime;
  }

  model WidgetDetails extends WidgetBase {
    manualUrl?: url;
  }

  @added(Versions.v2)
  model Gadget {
    id: Types.uuid;
    widgetId: Types.uuid;
    label: string;
  }

  model WidgetUpdate {
    name?: string;
    description?: string;
    price?: Fields.Price;
  }

  model WidgetPatchData is MergePatchUpdate<WidgetUpdate, "WidgetPatch{name}">;

  /** `sdkgen.tsp` reads `null` as unset here, and in `Schedule`. */
  model WidgetSearch {
    filter?: Fields.DateFilter;
    pagination?: Pagination.PaginatedBodyParams;
    schedule?: Fields.Schedule;
  }
}

namespace Pagination {
  model PaginatedQueryParams {
    @query
    @minValue(1)
    page?: int32 = 1;

    @query
    @minValue(1)
    pageSize?: int32 = 100;
  }

  model PaginatedBodyParams {
    @minValue(1)
    page?: int32 = 1;

    @minValue(1)
    pageSize?: int32 = 100;
  }

  model PaginatedResultsInfo {
    page: int32;
    pageSize: integer;
    totalItems?: integer;
  }
}

namespace Responses {
  model Success {
    status: int32;
    message: string;
  }

  model OkT<T> extends Success {
    ...OkResponse;
    status: int32 = 200;
    data: T;
  }

  model CreatedT<T> extends Success {
    ...CreatedResponse;
    status: int32 = 201;
    data: T;
  }

  model PaginatedT<T> extends Success {
    ...OkResponse;
    status: int32 = 200;
    items: T[];
    paginationInfo: Pagination.PaginatedResultsInfo;
  }

  model SortedT<T> extends Success {
    ...OkResponse;
    status: int32 = 200;
    items: T[];
    sortOrder: "asc" | "desc";
  }

  model FilteredT<ItemsT, FilterT> extends Success {
    ...OkResponse;
    status: int32 = 200;
    items: ItemsT[];
    filter: FilterT;
  }

  @error
  model Error {
    ...NotFoundResponse;
    status: int32 = 404;
    message: string;
  }

  /** Which protocol versions a server serves. */
  @added(Versions.v2)
  model VersionErrorDetail {
    requested: string;
    supported: string[];
  }

  /** The requested protocol version isn't one the server serves. */
  @added(Versions.v2)
  @error
  model VersionNotSupported {
    @statusCode statusCode: 400;
    status: int32 = 400;
    detail: VersionErrorDetail;
  }

  /** The requested protocol version is no longer served. */
  @added(Versions.v2)
  @error
  model VersionGone {
    @statusCode statusCode: 410;
    status: int32 = 410;
    message: string;
  }

  /** `R`, or an error about the requested protocol version. The union is in every
   * version; its error variants were added in v2. */
  union WithVersionErrors<R> {
    R,

    @added(Versions.v2)
    VersionNotSupported,

    @added(Versions.v2)
    VersionGone,
  }

  /** An error about the requested protocol version. The variants share a literal
   * `statusCode`, but it's HTTP metadata, not a property of the body. */
  @added(Versions.v2)
  union VersionError {
    notSupported: VersionNotSupported,
    gone: VersionGone,
  }
}

/** Reusable route interfaces. The concrete routes are in `Widgets.Api`. */
namespace Routes {
  interface WidgetRoutes {
    @get
    list(...Pagination.PaginatedQueryParams): Responses.PaginatedT<Models.WidgetBase>;

    @get
    read(@path widgetId: Types.uuid): Responses.OkT<Models.WidgetDetails> | Responses.Error;

    @post
    @route("/search")
    search(@body search: Models.WidgetSearch): Responses.FilteredT<Models.WidgetBase, Fields.DateFilter>;

    @patch(#{ implicitOptionality: false })
    update(
      @path widgetId: Types.uuid,
      @header contentType: "application/merge-patch+json",
      @body patch: Models.WidgetPatchData,
    ): Responses.OkT<Models.WidgetDetails> | Responses.Error;
  }
}

namespace Api {
  @tag("Widgets")
  @route("/widgets")
  namespace Widgets {
    alias Router = Routes.WidgetRoutes;

    @tag("required")
    op list is Router.list;

    @tag("required")
    op read is Router.read;

    @tag("optional")
    op search is Router.search;

    @tag("experimental")
    op update is Router.update;

    @removed(Versions.v2)
    @tag("optional")
    @get
    @route("/legacy")
    op legacyList(): Responses.SortedT<Models.WidgetBase>;
  }

  @tag("Gadgets")
  @route("/gadgets")
  namespace Gadgets {
    @added(Versions.v2)
    @tag("optional")
    @post
    op create(@body gadget: Models.Gadget): Responses.CreatedT<Models.Gadget>;
  }

  @tag("Health")
  @route("/health")
  namespace Health {
    @tag("optional")
    @get
    op check(...Headers): Responses.WithVersionErrors<HealthReport>;
  }

  /** One parameter per built-in scalar, named after it, for `cases/parameter-cases.json`. */
  @tag("Samples")
  @route("/samples")
  namespace Samples {
    @tag("optional")
    @get
    op list(
      @query string?: string,
      @query integer?: integer,
      @query int32?: int32,
      @query float64?: float64,
      @query boolean?: boolean,
      @query plainDate?: plainDate,
      @query utcDateTime?: utcDateTime,
    ): Responses.OkT<ScalarSamples>;

    @tag("optional")
    @get
    op read(@path id: int32): Responses.OkT<ScalarSamples>;

    @tag("optional")
    @post
    @route("/search")
    op search(@body body: { page?: int32; flag?: boolean }): Responses.OkT<ScalarSamples>;
  }
}

/** Request and response headers only: route parameters and response headers, never a body. */
model Headers {
  @header("Widgets-Version") widgetsVersion?: string;
  @header requestId?: string;
}

/** A response that spreads `Headers`: its body is its own properties. */
model HealthReport {
  ...Headers;
  @statusCode statusCode: 200;
  healthy: boolean;
  checkedAt: utcDateTime;
}

/** One property per built-in scalar, named after it, for `cases/scalar-cases.json`. */
model ScalarSamples {
  string?: string;
  boolean?: boolean;
  integer?: integer;
  int32?: int32;
  float64?: float64;
  plainDate?: plainDate;
  plainTime?: plainTime;
  utcDateTime?: utcDateTime;
  offsetDateTime?: offsetDateTime;
  dateOrTimestamp?: plainDate | utcDateTime | offsetDateTime;
}
