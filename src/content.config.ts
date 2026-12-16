import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { file, glob } from 'astro/loaders';
import { microblogSchema } from './microblog.schema';

const repositories = defineCollection({
  loader: file('src/content/repositories.json'),
  schema: z.object({
    name: z.string(),
    description: z.string().nullable(),
    language: z.string().nullable(),
    url: z.url(),
    createdAt: z.string(),
  }),
});

const projects = defineCollection({
  loader: file('src/content/projects.json'),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    url: z.string().optional(),
    client: z.string().optional(),
    clientUrl: z.string().optional(),
    synopsis: z.string().optional(),
    body: z.string().optional().meta({ contentMediaType: 'text/markdown' }),
    primaryImage: z.string().optional(),
    projectIcon: z.string().optional(),
    galleryImages: z
      .array(z.object({ image: z.string(), alt: z.string().default('') }))
      .default([]),
    dateCompleted: z.string().optional(),
    year: z.string().optional(),
    yearRange: z.string().optional(),
    status: z.enum(['in-development', 'completed', 'archived', 'future', '']).optional(),
    publicTags: z.string().optional(),
    internalTags: z.string().optional(),
  }),
});

const microblog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/microblog' }),
  schema: microblogSchema,
});

export const collections = { repositories, projects, microblog };
