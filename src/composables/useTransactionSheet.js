import { reactive } from 'vue'

// Singleton: the panel to add, edit or delete a transaction, opened from any view.
// `dated` says whether the occurrence carries its own date; without a year filter
// the lists show the records themselves, and a change applies to the whole series.
const request = reactive({ id: 0, action: null, occurrence: null, dated: false })

export function useTransactionSheet() {
  const open = (action, occurrence = null, dated = false) => {
    Object.assign(request, { id: request.id + 1, action, occurrence, dated })
  }
  return {
    request,
    add:    ()                      => open('add'),
    edit:   (occurrence, dated = true) => open('edit', occurrence, dated),
    remove: (occurrence, dated = true) => open('delete', occurrence, dated),
    close:  ()                      => { request.action = null },
  }
}
