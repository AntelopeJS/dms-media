import {
  EnsureMediaFolder,
  ImportMediaAsset,
  type MediaDeclarationResult,
} from "@antelopejs/interface-dms-media";

type FolderDeclaration = Parameters<typeof EnsureMediaFolder>[0];
type AssetDeclaration = Parameters<typeof ImportMediaAsset>[0];

interface RequiresTenant {
  tenantId: string;
}

type Tenantless<Declaration extends RequiresTenant> = Omit<
  Declaration,
  "tenantId"
>;

interface TextAssetDeclaration extends Omit<AssetDeclaration, "source"> {
  source: AssetDeclaration["source"] | { load: () => string };
}

interface JavaScriptCaller {
  EnsureMediaFolder(
    declaration: Tenantless<FolderDeclaration>,
  ): Promise<MediaDeclarationResult>;
  ImportMediaAsset(
    declaration: Tenantless<AssetDeclaration> | TextAssetDeclaration,
  ): Promise<MediaDeclarationResult>;
}

export const javaScript: JavaScriptCaller = {
  EnsureMediaFolder,
  ImportMediaAsset,
};
