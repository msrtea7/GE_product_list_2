// 价格说明弹窗：每次进入页面都会显示，点“我已知晓”关闭。
export function initNotice() {
  const notice = document.getElementById("priceNotice");
  const confirm = document.getElementById("noticeConfirm");
  if (!notice || !confirm) return { show() {} };

  confirm.addEventListener("click", () => {
    notice.hidden = true;
  });

  return {
    show() {
      notice.hidden = false; // 不自动聚焦，避免出现焦点红框
    },
  };
}
