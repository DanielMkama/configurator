import type { Dims, MetalId, TileId } from "../config";

export type ApplyInput = {
  imageBase64: string;
  tile: TileId;
  metal: MetalId;
  light: number;
  maskDataUrl?: string;
  dims?: Dims;
};

export interface ImageEditProvider {
  id: string;
  isConfigured(): boolean;
  edit(args: { image: Blob; mask?: Blob; prompt: string }): Promise<string>;
}
