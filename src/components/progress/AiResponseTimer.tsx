/**
 * Akalin UI - Yapay Zeka Yanıt Süresi ve İlerleme Sayacı (AiResponseTimer).
 * Kullanıcı yapay zekaya prompt gönderdikten sonra geçen süreyi (kronometre sayacı)
 * canlı olarak gösteren, yanıt geciktiğinde aktif model ve sağlayıcı bilgilerini de
 * sunarak kullanıcıyı bilgilendiren ve sonlandırma aksiyonu sağlayan ilerleme bileşenidir.
 */
import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    Clock,
    Square,
    Timer,
    Cpu,
    Sparkles,
    Globe,
    CheckCircle2,
    Loader2,
    Circle,
    Activity,
} from 'lucide-react';
import './AiResponseTimer.css';

export interface AiResponseStageStep {
    /** Benzersiz adım anahtarı */
    id?: string;
    /** Adım başlığı (Örn: "Sanal tarayıcı bağlantısı", "Yanıt üretiliyor") */
    label: string;
    /** Opsiyonel kısa ek bilgi (Örn: proxy IP, warm sekme, token sayısı) */
    detail?: string;
    /** Adım durumu */
    status: 'done' | 'active' | 'pending';
}

export interface AiResponseTimerProps {
    /** Başlangıçtan itibaren geçen işlem süresi (saniye) */
    elapsedSeconds: number;
    /** Yanıt üretimini durdurma / iptal fonksiyonu */
    onStop?: () => void;
    /** Aktif uzman ajan adı (Örn: "Kampanya Uzmanı", "Stok Uzmanı") */
    agentName?: string;
    /** Aktif yapay zeka sağlayıcısı (Örn: "Ollama (Yerel LLM)", "Google Gemini") */
    providerName?: string;
    /** Aktif model adı (Örn: "llama3.3", "qwen2.5:14b", "gemini-2.5-flash") */
    modelName?: string;
    /** Süre göstergesinin yanında yer alacak özel durum metni */
    statusText?: string;
    /** Anlık aktif aşama başlığı (Örn: "Prompt gönderildi, yanıt bekleniyor") */
    liveStageLabel?: string;
    /** Anlık aktif aşama detaylı açıklaması */
    liveStageDetail?: string;
    /** Adım adım canlı süreç listesi */
    liveSteps?: AiResponseStageStep[];
    /** Arka plandan akıtılan son canlı telemetri / durum satırları */
    liveLogs?: string[];
    /** Akış sırasında şu ana kadar alınan karakter sayısı */
    streamedCharCount?: number;
    /** İlk token süresi (ms) */
    ttftMs?: number;
    /** Belirli bir eşiği aşınca uzun bekleme uyarı kartı gösterilsin mi? (Varsayılan: true) */
    showLongWaitingWarning?: boolean;
    /** Uzun bekleme uyarısının devreye gireceği saniye eşiği (Varsayılan: 10) */
    longWaitingThreshold?: number;
    /** İnce nabız/zaman ilerleme çubuğu gösterilsin mi? (Varsayılan: true) */
    showProgressBar?: boolean;
    /** Ekstra CSS sınıfı */
    className?: string;
}

const AiResponseTimer: React.FC<AiResponseTimerProps> = ({
    elapsedSeconds = 0,
    onStop,
    agentName,
    providerName,
    modelName,
    statusText,
    liveStageLabel,
    liveStageDetail,
    liveSteps,
    liveLogs,
    streamedCharCount = 0,
    ttftMs = 0,
    showLongWaitingWarning = true,
    longWaitingThreshold = 10,
    showProgressBar = true,
    className = ''
}) => {
    const { t } = useTranslation();

    const isLongWaiting = showLongWaitingWarning && elapsedSeconds >= longWaitingThreshold;

    const providerLower = (providerName || '').toLowerCase();
    const modelLower = (modelName || '').toLowerCase();

    // Modelin yerel (Ollama vb.) veya sanal tarayıcı (Web) olup olmadığını tespit et
    const isLocalModel =
        providerLower.includes('ollama') ||
        providerLower.includes('yerel') ||
        providerLower.includes('local');

    const isBrowserModel =
        providerLower.includes('tarayıcı') ||
        providerLower.includes('browser') ||
        providerLower.includes('web') ||
        modelLower.includes('-web');

    // Süreyi dakika:saniye formatına dönüştür (örn: 1m 12s veya 14s)
    const formatDuration = (seconds: number): string => {
        if (seconds < 60) return `${seconds}s`;
        const mins = Math.floor(seconds / 60);
        const remSecs = seconds % 60;
        return `${mins}m ${remSecs}s`;
    };

    const estimatedTokens = streamedCharCount > 0 ? Math.max(1, Math.round(streamedCharCount / 4)) : 0;
    const recentLogs = (liveLogs || []).filter((line) => line && line.trim()).slice(-3);
    const hasRichDetails = Boolean(
        liveStageLabel ||
        liveStageDetail ||
        (liveSteps && liveSteps.length > 0) ||
        recentLogs.length > 0 ||
        modelName ||
        providerName ||
        estimatedTokens > 0
    );

    return (
        <div className={`ai-response-timer-wrapper ${className}`}>
            {/* 1. Kompakt Süre, Model Özeti ve Anlık Durdurma Çubuğu */}
            <div className="ai-response-timer-bar">
                <div className="ai-response-timer-badge">
                    <Clock size={13} className="ai-response-timer-icon pulse" />
                    <span className="ai-response-timer-text">
                        {statusText || t('Geçen Süre')}:
                    </span>
                    <strong className="ai-response-timer-seconds">
                        {formatDuration(elapsedSeconds)}
                    </strong>
                </div>

                {ttftMs > 0 && (
                    <span className="ai-response-metric-pill">
                        {t('auto_ai_ilk_yanit', 'İlk Yanıt')}: {(ttftMs / 1000).toFixed(1)}s
                    </span>
                )}

                {estimatedTokens > 0 && (
                    <span className="ai-response-metric-pill accent">
                        ~{estimatedTokens} {t('auto_ai_token_akiyor', 'token akıyor')}
                    </span>
                )}

                {onStop && !isLongWaiting && (
                    <button
                        type="button"
                        className="ai-btn-inline-stop"
                        onClick={onStop}
                        title={t('Yanıtı Durdur')}
                    >
                        <Square size={10} fill="currentColor" />
                        <span>{t('Durdur')}</span>
                    </button>
                )}
            </div>

            {/* 2. Hareketli Zaman İlerleme Çizgisi */}
            {showProgressBar && (
                <div className="ai-response-timer-progress-track">
                    <div className="ai-response-timer-progress-fill" />
                </div>
            )}

            {/* 3. Canlı Süreç & Aşama Detay Kartı (0. saniyeden itibaren görünür) */}
            {hasRichDetails && (
                <div className="ai-live-detail-card">
                    <div className="ai-live-detail-header">
                        <div className="ai-live-detail-model">
                            {isLocalModel ? (
                                <Cpu size={13} className="ai-model-info-icon local" />
                            ) : isBrowserModel ? (
                                <Globe size={13} className="ai-model-info-icon browser" />
                            ) : (
                                <Sparkles size={13} className="ai-model-info-icon cloud" />
                            )}
                            <span className="ai-model-info-agent">
                                {agentName || t('Yapay Zeka Asistanı')}
                            </span>
                            {providerName && (
                                <>
                                    <span className="ai-model-info-divider">•</span>
                                    <span className="ai-model-info-provider">{providerName}</span>
                                </>
                            )}
                            {modelName && (
                                <code className="ai-model-info-code">{modelName}</code>
                            )}
                        </div>
                        {liveStageLabel && (
                            <span className="ai-live-stage-pill">
                                <Activity size={11} className="ai-live-stage-icon" />
                                <span>{liveStageLabel}</span>
                            </span>
                        )}
                    </div>

                    {liveStageDetail && (
                        <p className="ai-live-stage-detail">{liveStageDetail}</p>
                    )}

                    {liveSteps && liveSteps.length > 0 && (
                        <div className="ai-live-steps-list">
                            {liveSteps.map((step, idx) => (
                                <div
                                    key={step.id || idx}
                                    className={`ai-live-step-item status-${step.status}`}
                                >
                                    <span className="ai-live-step-icon">
                                        {step.status === 'done' ? (
                                            <CheckCircle2 size={13} />
                                        ) : step.status === 'active' ? (
                                            <Loader2 size={13} className="ai-live-step-spin" />
                                        ) : (
                                            <Circle size={11} />
                                        )}
                                    </span>
                                    <span className="ai-live-step-label">{step.label}</span>
                                    {step.detail && (
                                        <span className="ai-live-step-detail">{step.detail}</span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {recentLogs.length > 0 && (
                        <div className="ai-live-logs-box">
                            {recentLogs.map((logLine, idx) => (
                                <div key={idx} className="ai-live-log-line">
                                    {logLine}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* 4. Uzun Süre Uyarısı & Durdurma Kartı */}
            {isLongWaiting && (
                <div className="ai-long-waiting-card">
                    <div className="ai-long-waiting-header">
                        <Timer size={15} className="ai-long-waiting-icon pulse" />
                        <strong className="ai-long-waiting-title">
                            {t('Yapay zekanın yanıt vermesi beklenenden uzun sürüyor')} ({formatDuration(elapsedSeconds)})
                        </strong>
                    </div>

                    <p className="ai-long-waiting-desc">
                        {isLocalModel
                            ? t('Yerel model (Ollama), model ağırlıklarını bilgisayarınızın RAM/VRAM belleğine yüklerken veya derin analiz yaparken yanıt üretimi biraz zaman alabilir. Dilerseniz bekleyebilir veya işlemi durdurabilirsiniz.')
                            : isBrowserModel
                                ? t('Sanal tarayıcı modeli hedef web arayüzünde yanıtın tamamlanmasını bekliyor. Proxy geçişi veya uzun tablo/metin üretimi nedeniyle ek süre gerekebilir.')
                                : t('Bulut yapay zeka servisi geniş veri bağlamını işlediği için yanıt üretimi devam ediyor. Dilerseniz bekleyebilir veya işlemi durdurabilirsiniz.')}
                    </p>

                    {onStop && (
                        <div className="ai-long-waiting-actions">
                            <button
                                type="button"
                                className="ai-btn-long-waiting-stop"
                                onClick={onStop}
                                title={t('Yanıtı Durdur')}
                            >
                                <Square size={12} fill="currentColor" />
                                <span>{t('Yanıtı Durdur')}</span>
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default AiResponseTimer;
