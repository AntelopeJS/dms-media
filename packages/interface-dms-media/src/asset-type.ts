import {
  ComponentBuilder,
  type ComponentInfoSerialized,
} from "@antelopejs/interface-dms/component";
import {
  DataType,
  RegisterDataType,
} from "@antelopejs/interface-dms/base/data-types";
import { z } from "zod";
import { type AssetBindingConfig, RegisterAssetBinding } from "./bindings";

/** Id of the data type `AssetType` registers. */
export const ASSET_DATA_TYPE_ID = "asset";
/** Frontend component the implementer renders as the asset field widget. */
export const ASSET_PICKER_COMPONENT = "dms-media-asset-picker";

/** What an `AssetType` field accepts and where its uploads go. */
export interface AssetTypeOptions extends Record<string, unknown> {
  /** Stores an array of asset ids instead of one id. Defaults to false. */
  multiple?: boolean;
  /** Most ids a `multiple` field accepts. Ignored without `multiple`. */
  max?: number;
  /**
   * Types the picker accepts, such as `image/*` or `application/pdf`. With a
   * `binding`, the server also refuses any other type in the linked folder and
   * its subfolders. The library's own type policy applies on top.
   */
  mimetypes?: string[];
  /** Folder the field's uploads land in, registered with `RegisterAssetBinding`. */
  binding?: AssetBindingConfig;
}

/** Options `AssetType` sends to the picker component. The binding's ACL is never among them. */
export interface AssetPickerComponentOptions {
  /** Whether the picker selects several assets. */
  multiple?: boolean;
  /** Most assets the picker selects when `multiple` is set. */
  max?: number;
  /** Types the picker accepts. */
  mimetypes?: string[];
  /** Id of the binding whose folder the picker opens on and uploads into. */
  bindingId?: string;
}

/**
 * Form field referencing media library assets by id: one id, or an array of
 * ids when `multiple` is set. It never stores file bytes or delivery URLs.
 */
@RegisterDataType(ASSET_DATA_TYPE_ID)
export class AssetType extends DataType {
  constructor(public readonly options: AssetTypeOptions = {}) {
    super([], undefined, options);
    if (options.binding) {
      RegisterAssetBinding({
        ...options.binding,
        field: {
          multiple: options.multiple,
          max: options.max,
          mimetypes: options.mimetypes,
        },
      });
    }
  }

  protected defaultInputComponent(): ComponentInfoSerialized {
    return new ComponentBuilder<AssetPickerComponentOptions>(
      ASSET_PICKER_COMPONENT,
    )
      .options({
        multiple: this.options.multiple,
        max: this.options.max,
        mimetypes: this.options.mimetypes,
        bindingId: this.options.binding?.id,
      })
      .serializeSync();
  }

  /**
   * Checks the shape of the value only: a nonempty id, or an array of them, at
   * most `max` long and possibly empty. It does not check that an asset exists,
   * belongs to the tenant or has an accepted type: the code that consumes the
   * value must.
   */
  getValidation(): z.ZodType {
    const idSchema = z.string().min(1);
    if (!this.options.multiple) {
      return idSchema;
    }
    if (this.options.max !== undefined) {
      return z.array(idSchema).max(this.options.max);
    }
    return z.array(idSchema);
  }
}
