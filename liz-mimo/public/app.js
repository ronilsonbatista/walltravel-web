(() => {
  const form = document.getElementById("mimoForm");
  const amountInput = document.getElementById("amount");
  const nameInput = document.getElementById("name");
  const messageInput = document.getElementById("message");
  const submitBtn = document.getElementById("submitBtn");
  const statusEl = document.getElementById("status");
  const setupBanner = document.getElementById("setupBanner");
  const brandName = document.getElementById("brandName");
  const nextStep = document.getElementById("nextStep");
  const nextTitle = document.getElementById("nextTitle");
  const nextCopy = document.getElementById("nextCopy");
  const pixRow = document.getElementById("pixRow");
  const pixKeyField = document.getElementById("pixKeyField");
  const copyPix = document.getElementById("copyPix");
  const pixAmountHint = document.getElementById("pixAmountHint");
  const presets = document.querySelectorAll(".presets button");

  let config = {
    mode: "setup",
    lizName: "Liz",
    hasMercadoPago: false,
    hasPix: false,
  };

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

  function openNextStep({ title, copy, pixKey, amountLabel }) {
    nextStep.hidden = false;
    nextStep.classList.add("is-open");
    nextTitle.textContent = title;
    nextCopy.textContent = copy;
    if (pixKey) {
      pixRow.hidden = false;
      pixKeyField.value = pixKey;
      pixAmountHint.hidden = !amountLabel;
      pixAmountHint.textContent = amountLabel
        ? `Confirme o valor de ${amountLabel} no app do banco.`
        : "";
    } else {
      pixRow.hidden = true;
      pixAmountHint.hidden = true;
    }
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
      setStatus("Selecione a chave e copie manualmente (Ctrl/Cmd+C).", true);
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
      if (config.mode === "mercadopago") {
        submitBtn.textContent = "Pagar com Mercado Pago";
      } else if (config.mode === "pix") {
        submitBtn.textContent = "Continuar com Pix";
      } else {
        submitBtn.textContent = "Continuar";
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

    const amount = parseAmount(amountInput.value);
    if (!Number.isFinite(amount) || amount <= 0) {
      setStatus("Digite um valor válido em reais.", true);
      amountInput.focus();
      return;
    }

    submitBtn.disabled = true;
    setStatus("Preparando…");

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
            copy:
              "Esta página está pronta, mas o pagamento ainda precisa da chave Pix ou do token do Mercado Pago do operador. Volte em breve.",
          });
        }
        return;
      }

      if (data.mode === "mercadopago" && data.checkoutUrl) {
        setStatus("Abrindo Mercado Pago…");
        window.location.href = data.checkoutUrl;
        return;
      }

      if (data.mode === "pix" && data.pixKey) {
        setStatus("");
        openNextStep({
          title: "Pague com Pix",
          copy: data.instructions,
          pixKey: data.pixKey,
          amountLabel: data.amountFormatted || formatBrl(amount),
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
