import { ref } from 'vue'

// Singleton: one question at a time, answered in the app's own dialog instead of the browser's confirm().
const question = ref(null) // { title, message, action, danger, resolve }

export function useConfirm() {
  /** Resolves to true when the user accepts. */
  const confirm = ({ title, message, action = 'Aceptar', danger = false }) =>
    new Promise((resolve) => {
      question.value?.resolve(false)
      question.value = { title, message, action, danger, resolve }
    })

  const answer = (yes) => {
    question.value?.resolve(yes)
    question.value = null
  }

  return { question, confirm, answer }
}
