import { reactive } from 'vue';

export function usePager(pageSize = 10) {
  const pager = reactive({
    current: 1,
    pageSize,
    showSizeChanger: true,
    pageSizeOptions: ['10', '20', '50', '100'],
    showTotal(total: number) {
      return `共 ${total} 条`;
    },
  });
  function onPage(page: { current?: number; pageSize?: number }) {
    pager.current = page.current ?? 1;
    pager.pageSize = page.pageSize ?? pager.pageSize;
  }
  function resetPage() {
    pager.current = 1;
  }
  return { onPage, pager, resetPage };
}
