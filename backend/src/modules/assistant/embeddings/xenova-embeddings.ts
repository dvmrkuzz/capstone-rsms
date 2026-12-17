/* eslint-disable no-unused-vars -- the TypeScript-aware @typescript-eslint/no-unused-vars checks this file; the base rule misreads enum members, constructor parameter properties and parameter names in function types as unused */
import { Embeddings, EmbeddingsParams } from '@langchain/core/embeddings';

// @xenova/transformers is ESM-only; this backend compiles to CommonJS,
// so the model pipeline must be loaded via a dynamic import at runtime.
// The part of the feature-extraction pipeline this file uses.
type FeatureExtractor = (
  ...args: [text: string, options: { pooling: 'mean'; normalize: boolean }]
) => Promise<{ data: Float32Array }>;

let extractorPromise: Promise<FeatureExtractor> | null = null;

function getExtractor(): Promise<FeatureExtractor> {
  extractorPromise ??= (async () => {
    const { pipeline } = await import('@xenova/transformers');
    const extractor = await pipeline(
      'feature-extraction',
      'Xenova/all-MiniLM-L6-v2',
    );
    return extractor as unknown as FeatureExtractor;
  })();
  return extractorPromise;
}

export class XenovaEmbeddings extends Embeddings {
  constructor(params: EmbeddingsParams = {}) {
    super(params);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    const extractor = await getExtractor();
    const vectors: number[][] = [];
    for (const text of texts) {
      vectors.push(await this.embedOne(extractor, text));
    }
    return vectors;
  }

  async embedQuery(text: string): Promise<number[]> {
    const extractor = await getExtractor();
    return this.embedOne(extractor, text);
  }

  private async embedOne(
    extractor: FeatureExtractor,
    text: string,
  ): Promise<number[]> {
    const output = await extractor(text, { pooling: 'mean', normalize: true });
    return Array.from(output.data);
  }
}
