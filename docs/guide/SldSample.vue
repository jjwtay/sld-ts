<script setup lang="ts">
import { computed, ref } from "vue";

import { draw } from "./draw.ts";
import type { Sample } from "./samples.ts";

const { sample } = defineProps<{ sample: Sample }>();
const xml = ref(sample.sld);
const result = computed(() => draw(sample, xml.value));
</script>

<template>
  <div class="sample">
    <div class="shown">
      <div
        class="map"
        role="img"
        :aria-label="`${sample.title}, drawn with the style`"
        v-html="result.map"
      />
      <ul class="legend">
        <li v-for="(entry, i) in result.legend" :key="i">
          <span aria-hidden="true" v-html="entry.svg" />{{ entry.title }}
        </li>
      </ul>
    </div>
    <ul v-if="result.reports.length > 0" class="reports" role="status">
      <li v-for="report in result.reports" :key="report">{{ report }}</li>
    </ul>
    <textarea
      v-model="xml"
      :aria-label="`The style for ${sample.title}`"
      spellcheck="false"
      rows="16"
    />
    <button v-if="xml !== sample.sld" type="button" @click="xml = sample.sld">Put it back</button>
  </div>
</template>

<style scoped>
.shown {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px 24px;
}
.map {
  width: 320px;
  max-width: 100%;
  min-height: 60px;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  /* As a sheet of paper, also in the dark. */
  background: #fbfaf5;
}
.map :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}
.sample .legend {
  margin: 0;
  padding: 10px 14px;
  border-radius: 8px;
  background: #fbfaf5;
  color: #33342f;
  font-size: 14px;
  list-style: none;
}
.legend li {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
}
.legend:empty {
  display: none;
}
.sample .reports {
  margin: 12px 0 0;
  padding: 8px 12px 8px 28px;
  border-radius: 8px;
  background: var(--vp-c-warning-soft);
  font-size: 14px;
  overflow-wrap: anywhere;
}
textarea {
  width: 100%;
  margin-top: 12px;
  padding: 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-code-block-bg);
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  line-height: 1.5;
  white-space: pre;
  overflow: auto;
  resize: vertical;
}
button {
  padding: 4px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  font-size: 14px;
}
</style>
