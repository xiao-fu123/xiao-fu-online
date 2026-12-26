<script setup lang="ts">
import { useCounterStore } from '~/stores/counter'

const counter = useCounterStore()
</script>

<template>
  <main class="home">
    <h1>Nuxt 3 + Vant 4 + Pinia</h1>
    <p>count: {{ counter.count }}</p>
    <div class="actions">
      <van-button type="primary" @click="counter.increment">增加</van-button>
      <van-button @click="counter.reset">重置</van-button>
    </div>
  </main>
</template>

<style scoped>
.home {
  padding: 24px 16px;
}

.actions {
  display: flex;
  gap: 12px;
}
</style>
