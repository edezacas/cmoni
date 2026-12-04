<template>
  <AppModal v-if="question" :title="question.title" @close="answer(false)">
    <p class="text-[15px] text-muted">{{ question.message }}</p>
    <div class="grid grid-cols-2 gap-2 mt-6">
      <button class="btn btn-secondary" @click="answer(false)">Cancelar</button>
      <button class="btn btn-primary" :class="question.danger && '!bg-accent-strong !text-white hover:!bg-accent-strong/85'" autofocus
              @click="answer(true)">{{ question.action }}</button>
    </div>
  </AppModal>
</template>

<script setup>
import { useConfirm } from '../composables/useConfirm.js'
import AppModal from './AppModal.vue'

const { question, answer } = useConfirm()
</script>
