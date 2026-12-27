<script setup lang="ts">
import SldSample from "./SldSample.vue";
import { SAMPLES } from "./samples.ts";

const [areas, roads, places, raster] = SAMPLES;
</script>

# Try it

These maps and legends are made in your browser by the packages. **Change a style, and they
change too.** What a style has that cannot be used is told above it.

A few lines of code draw what [`@sld-ts/evaluate`](/packages/evaluate) and
[`@sld-ts/legend`](/packages/legend) give as SVG. They only do what these samples need, such as
the marks `circle`, `square`, `triangle`, `star` and `cross`.

## Areas

{{ areas.text }}

<SldSample :sample="areas" />

## Roads

{{ roads.text }}

<SldSample :sample="roads" />

## Places

{{ places.text }}

<SldSample :sample="places" />

## A raster

{{ raster.text }}

<SldSample :sample="raster" />
