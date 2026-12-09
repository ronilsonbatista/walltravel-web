(() => {
  const form = document.getElementById("mimoForm");
  const amountInput = document.getElementById("amount");
  const nameInput = document.getElementById("name");
  const messageInput = document.getElementById("message");
  const submitBtn = document.getElementById("submitBtn");
  const statusEl = document.getElementById("status");
  const setupBanner = document.getElementById("setupBanner");
  const brandName = document.getElementById("brandName");
  const amountHint = document.getElementById("amountHint");
  const nextStep = document.getElementById("nextStep");
  const nextTitle = document.getElementById("nextTitle");
  const nextCopy = document.getElementById("nextCopy");
  const pixRow = document.getElementById("pixRow");
  const pixKeyField = document.getElementById("pixKeyField");
  const copyPix = document.getElementById("copyPix");
  const pixAmountHint = document.getElementById("pixAmountHint");
  const qrWrap = document.getElementById("qrWrap");
  const qrImage = document.getElementById("qrImage");
  const payWait = document.getElementById("payWait");
  const paidLink = document.getElementById("paidLink");
  const presets = document.querySelectorAll(".presets button");

  let config = {
    mode: "setup",
    lizName: "Liz",
    hasSyncPay: false,
    hasPix: false,
    minAmount: 0,
  };

  /** @type {ReturnType<typeof setInterval> | null} */
  let pollTimer = null;

  function setStatus(text, isError = false) {
    statusEl.textContent = text || "";
    statusEl.classList.toggle("is-error", Boolean(isError && text));
  }

  function parseAmount(raw) {
    const normalized = String(raw || "")
      .trim()
      .replace(/\s/g, "")
      .replace(",", ".");
    const value = Number(normalized);
    return Number.isFinite(value) ? value : NaN;
  }

  function formatBrl(value) {
    return value.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function startPolling(identifier, pollToken) {
    stopPolling();
    if (!identifier || !pollToken) return;
    pollTimer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/status/${encodeURIComponent(identifier)}?t=${encodeURIComponent(
            pollToken
          )}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.status === "completed") {
          stopPolling();
          window.location.href = "/sucesso.html";
        }
      } catch {
        // keep waiting
      }
    }, 3000);
  }

  function openNextStep({
    title,
    copy,
    pixPayload,
    qrDataUrl,
    amountLabel,
    watchIdentifier,
    pollToken,
    isCopyPasteCode,
  }) {
    nextStep.hidden = false;
    nextStep.classList.add("is-open");
    nextTitle.textContent = title;
    nextCopy.textContent = copy;

    if (pixPayload) {
      pixRow.hidden = false;
      pixKeyField.value = pixPayload;
      pixAmountHint.hidden = !amountLabel;
      pixAmountHint.textContent = amountLabel
        ? isCopyPasteCode
          ? `Valor da cobrança: ${amountLabel}. Cole o código no Pix Copia e Cola.`
          : `Confirme o valor de ${amountLabel} no app do banco.`
        : "";

      if (isCopyPasteCode && qrDataUrl && qrDataUrl.startsWith("data:image/")) {
        qrWrap.hidden = false;
        qrImage.src = qrDataUrl;
        payWait.hidden = false;
        paidLink.hidden = false;
      } else if (isCopyPasteCode) {
        qrWrap.hidden = true;
        qrImage.removeAttribute("src");
        payWait.hidden = false;
        paidLink.hidden = false;
      } else {
        qrWrap.hidden = true;
        qrImage.removeAttribute("src");
        payWait.hidden = true;
        paidLink.hidden = true;
      }
    } else {
      pixRow.hidden = true;
      qrWrap.hidden = true;
      pixAmountHint.hidden = true;
      payWait.hidden = true;
      paidLink.hidden = true;
    }

    if (watchIdentifier && pollToken) startPolling(watchIdentifier, pollToken);
    else stopPolling();

    nextStep.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  presets.forEach((btn) => {
    btn.addEventListener("click", () => {
      const value = btn.getAttribute("data-amount");
      amountInput.value = value;
      presets.forEach((b) => b.classList.toggle("is-active", b === btn));
      amountInput.focus();
    });
  });

  amountInput.addEventListener("input", () => {
    presets.forEach((b) => b.classList.remove("is-active"));
  });

  copyPix?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(pixKeyField.value);
      copyPix.textContent = "Copiado";
      setTimeout(() => {
        copyPix.textContent = "Copiar";
      }, 1600);
    } catch {
      pixKeyField.select();
      setStatus("Selecione o código e copie manualmente (Ctrl/Cmd+C).", true);
    }
  });

  async function loadConfig() {
    try {
      const res = await fetch("/api/config");
      config = await res.json();
      if (config.lizName) brandName.textContent = config.lizName;
      if (config.mode === "setup" && config.sampleNotice) {
        setupBanner.hidden = false;
        setupBanner.textContent = config.sampleNotice;
      } else {
        setupBanner.hidden = true;
      }
      if (config.mode === "syncpay") {
        submitBtn.textContent = "Quero mimar a Liz agora";
        amountHint.textContent =
          "Escolhe o tamanho do seu carinho. No Pix, a partir de R$ 1,00.";
      } else if (config.mode === "pix") {
        submitBtn.textContent = "Continuar com Pix e entrar na lista";
        amountHint.textContent =
          "Escolhe o tamanho do seu carinho — o que couber no seu dia.";
      } else {
        submitBtn.textContent = "Quero mimar a Liz agora";
      }
    } catch {
      setupBanner.hidden = false;
      setupBanner.textContent =
        "Não foi possível carregar a configuração. Recarregue a página.";
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("");
    nextStep.hidden = true;
    nextStep.classList.remove("is-open");
    stopPolling();

    const amount = parseAmount(amountInput.value);
    if (!Number.isFinite(amount) || amount <= 0) {
      setStatus("Digite um valor válido em reais.", true);
      amountInput.focus();
      return;
    }

    if (config.mode === "syncpay" && amount < 1) {
      setStatus("No SyncPay o valor mínimo é R$ 1,00.", true);
      amountInput.focus();
      return;
    }

    submitBtn.disabled = true;
    setStatus("Preparando Pix…");

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          name: nameInput.value,
          message: messageInput.value,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatus(data.error || "Não foi possível continuar.", true);
        if (data.mode === "setup") {
          openNextStep({
            title: "Quase lá",
            copy: "Esta página está pronta, mas o pagamento ainda precisa das credenciais SyncPay (ou chave Pix) do operador. Volte em breve.",
          });
        }
        return;
      }

      if (data.mode === "syncpay" && data.pixCode) {
        setStatus("");
        openNextStep({
          title: "Fecha o Pix e garante seu lugar 🎂",
          copy: data.instructions,
          pixPayload: data.pixCode,
          qrDataUrl: data.qrDataUrl,
          amountLabel: data.amountFormatted || formatBrl(amount),
          watchIdentifier: data.identifier,
          pollToken: data.pollToken,
          isCopyPasteCode: true,
        });
        return;
      }

      if (data.mode === "pix" && data.pixKey) {
        setStatus("");
        openNextStep({
          title: "Fecha o Pix e garante seu lugar 🎂",
          copy: data.instructions,
          pixPayload: data.pixKey,
          qrDataUrl: data.qrDataUrl,
          amountLabel: data.amountFormatted || formatBrl(amount),
          isCopyPasteCode: false,
        });
        return;
      }

      setStatus("Resposta inesperada do servidor.", true);
    } catch {
      setStatus("Falha de rede. Tente novamente.", true);
    } finally {
      submitBtn.disabled = false;
    }
  });

  loadConfig();
})();
