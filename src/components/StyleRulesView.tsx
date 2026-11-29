import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import type { AuthorStyleProfile, RuleCategory, StyleRule } from '../types/audit';
import {
  CATEGORY_LABELS,
  DEFAULT_RULE_ZH,
  UI_TEXT,
  type UiLanguage,
} from '../i18n/translations';

interface StyleRulesViewProps {
  lang: UiLanguage;
  rules: StyleRule[];
  onToggleRule: (id: string) => void;
  onAddRule: (rule: Omit<StyleRule, 'id' | 'enabled' | 'isCustom'>) => void;
  onDeleteRule: (id: string) => void;
  onResetDefaults: () => void;
  styleProfile: AuthorStyleProfile | null;
  isExtractingProfile: boolean;
  onExtractStyleProfile: (profileName: string, sampleLatex: string) => Promise<void>;
  onUpdateStyleProfile: (next: AuthorStyleProfile | null) => void;
  isBusy: boolean;
}

const CATEGORIES: RuleCategory[] = [
  'Anti-AI Fluff',
  'Physics Logic',
  'Structure & Flow',
  'LaTeX & Conventions',
];

export const StyleRulesView: React.FC<StyleRulesViewProps> = ({
  lang,
  rules,
  onToggleRule,
  onAddRule,
  onDeleteRule,
  onResetDefaults,
  styleProfile,
  isExtractingProfile,
  onExtractStyleProfile,
  onUpdateStyleProfile,
  isBusy,
}) => {
  const isZh = lang === 'zh';
  const t = UI_TEXT[lang].rules;
  const [viewMode, setViewMode] = useState<'rules' | 'profile'>('rules');
  const [category, setCategory] = useState<RuleCategory>('Physics Logic');
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | RuleCategory>('All');

  // Personal / Group Style Profile extraction form state
  const [profileNameInput, setProfileNameInput] = useState(
    styleProfile?.name || (isZh ? '我的理论物理学术风格' : 'My Research Group Voice')
  );
  const [samplePapersText, setSamplePapersText] = useState('');
  const sampleFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (styleProfile?.name) {
      setProfileNameInput(styleProfile.name);
    }
  }, [styleProfile?.name]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !description.trim()) return;
    onAddRule({
      category,
      label: label.trim(),
      description: description.trim(),
    });
    setLabel('');
    setDescription('');
  };

  const handleUploadSampleTex = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    Promise.all(files.slice(0, 2).map((f) => f.text())).then((texts) => {
      const combined = texts
        .map((txt, idx) => `% === Reference Paper ${idx + 1} ===\n${txt.trim()}`)
        .join('\n\n');
      setSamplePapersText((prev) => (prev.trim() ? `${prev.trim()}\n\n${combined}` : combined));
    });
    e.target.value = '';
  };

  const handleExtractSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!samplePapersText.trim() || isExtractingProfile || isBusy) return;
    await onExtractStyleProfile(profileNameInput, samplePapersText);
  };

  const enabledCount = rules.filter((r) => r.enabled).length;

  const visibleCategories = useMemo(() => {
    return categoryFilter === 'All' ? CATEGORIES : [categoryFilter];
  }, [categoryFilter]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  return (
    <div className="px-6 py-8 lg:px-12 max-w-5xl mx-auto space-y-7">
      {/* Notion Editorial Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#EAEAE7]">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-semibold text-[#37352F] tracking-tight leading-tight">
            {t.title}
          </h1>
          <p className="text-xs text-[#787774]">
            {t.subtitle}{' '}
            <span className="font-mono tabular-nums text-[#37352F] font-medium">
              · {t.activeSummary(enabledCount, rules.length)}
            </span>
            {styleProfile?.enabled && (
              <span className="text-[#2B7A50] font-medium">
                {' '}
                · {isZh ? `已启用个人风格：${styleProfile.name}` : `Voice active: ${styleProfile.name}`}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center gap-0.5 p-0.5 bg-[#F7F7F5] rounded-[6px] border border-[#EAEAE7]"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'rules'}
              onClick={() => setViewMode('rules')}
              className={`px-3 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
                viewMode === 'rules'
                  ? 'bg-white text-[#37352F] shadow-2xs'
                  : 'text-[#787774] hover:text-[#37352F]'
              }`}
            >
              {isZh ? `审校规则 (${rules.length})` : `Rulebook (${rules.length})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'profile'}
              onClick={() => setViewMode('profile')}
              className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
                viewMode === 'profile'
                  ? 'bg-white text-[#37352F] shadow-2xs'
                  : 'text-[#787774] hover:text-[#37352F]'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              {isZh ? '个人/课题组风格记忆' : 'Style Profile'}
            </button>
          </div>

          {viewMode === 'rules' && (
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#55534E] bg-white border border-[#E3E3DF] hover:bg-[#F7F7F5] rounded-[5px] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#787774]" />
              {t.resetDefaults}
            </button>
          )}
        </div>
      </div>

      {/* VIEW MODE 2: PERSONAL / RESEARCH GROUP STYLE PROFILE */}
      {viewMode === 'profile' ? (
        <div className="space-y-7">
          {/* Active Style Profile Display Card */}
          {styleProfile && (
            <section className="rounded-lg border border-[#EAEAE7] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEFED]">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className={`w-4 h-4 ${
                        styleProfile.enabled ? 'text-[#2B7A50]' : 'text-[#9B9A97]'
                      }`}
                    />
                    <h2 className="text-[15px] font-semibold text-[#37352F]">
                      {styleProfile.name}
                    </h2>
                    <span className="text-xs font-mono text-[#9B9A97]">
                      · {styleProfile.sourceSummary}
                    </span>
                  </div>
                  <p className="text-xs text-[#787774]">
                    {styleProfile.enabled
                      ? isZh
                        ? '已激活：后续的审稿、一键改写与划词微调都会自动注入此风格记忆。'
                        : 'Active: automatically injected into Referee, Rewriter, and Inline Micro-Edit.'
                      : isZh
                      ? '已暂停：勾选右侧开关可随时重新启用。'
                      : 'Paused: toggle on to inject into agents.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#37352F] cursor-pointer px-2.5 py-1 rounded-[5px] bg-[#F7F7F5] hover:bg-[#EFEFED]">
                    <input
                      type="checkbox"
                      checked={styleProfile.enabled}
                      onChange={() =>
                        onUpdateStyleProfile({
                          ...styleProfile,
                          enabled: !styleProfile.enabled,
                        })
                      }
                      className="h-3.5 w-3.5 rounded border-[#D3D3CE] text-[#2383E2]"
                    />
                    {isZh ? '启用风格注入' : 'Inject into Agents'}
                  </label>
                  <button
                    type="button"
                    onClick={() => onUpdateStyleProfile(null)}
                    className="p-1.5 text-[#9B9A97] hover:text-[#D44C47] hover:bg-[#FBE4E4]/60 rounded"
                    aria-label="Delete style profile"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                <div className="space-y-1">
                  <div className="font-medium text-[#787774]">
                    {isZh ? '总体学术语调与叙述特征' : 'Academic Voice Summary'}
                  </div>
                  <textarea
                    rows={3}
                    value={styleProfile.voiceSummary}
                    onChange={(e) =>
                      onUpdateStyleProfile({ ...styleProfile, voiceSummary: e.target.value })
                    }
                    className="w-full rounded-[5px] border border-[#E8E8E5] bg-[#FBFBFA] p-2.5 text-[13px] leading-relaxed text-[#37352F] focus:border-[#2383E2] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <div className="font-medium text-[#787774]">
                    {isZh ? '句式节奏与公式衔接习惯' : 'Sentence Cadence & Equation Bridges'}
                  </div>
                  <textarea
                    rows={3}
                    value={styleProfile.sentenceCadence}
                    onChange={(e) =>
                      onUpdateStyleProfile({
                        ...styleProfile,
                        sentenceCadence: e.target.value,
                      })
                    }
                    className="w-full rounded-[5px] border border-[#E8E8E5] bg-[#FBFBFA] p-2.5 text-[13px] leading-relaxed text-[#37352F] focus:border-[#2383E2] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-1 text-xs">
                <div className="space-y-1.5">
                  <div className="font-medium text-[#787774]">
                    {isZh ? '惯用学术表达 / 术语偏好' : 'Preferred Terms & Idioms'}
                  </div>
                  <ul className="space-y-1 text-[#37352F]">
                    {styleProfile.preferredTerms.map((term, i) => (
                      <li key={i} className="leading-snug">
                        · {term}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1.5">
                  <div className="font-medium text-[#787774]">
                    {isZh ? '刻意规避的腔调与禁用词' : 'Avoided Patterns'}
                  </div>
                  <ul className="space-y-1 text-[#55534E]">
                    {styleProfile.avoidedPhrases.map((p, i) => (
                      <li key={i} className="leading-snug">
                        · {p}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1.5">
                  <div className="font-medium text-[#787774]">
                    {isZh ? '符号与 LaTeX 书写习惯' : 'Notation & LaTeX Habits'}
                  </div>
                  <ul className="space-y-1 text-[#37352F]">
                    {styleProfile.notationHabits.map((h, i) => (
                      <li key={i} className="leading-snug">
                        · {h}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* Extract From 1-2 Representative Published .tex Papers */}
          <form
            onSubmit={(e) => void handleExtractSubmit(e)}
            className="rounded-lg bg-[#F7F7F5] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-[14px] font-semibold text-[#37352F]">
                  {isZh
                    ? '从代表作提炼个人 / 课题组风格档案'
                    : 'Distill Voice from Your Published .tex Papers'}
                </h2>
                <p className="text-xs text-[#787774] max-w-2xl leading-relaxed">
                  {isZh
                    ? '导入或粘贴 1–2 篇你或导师过往发表的代表作 .tex 正文，AI 会提炼出专属句式节奏、惯用表达和符号习惯，让后续改写更像你自己的学术声音而非千篇一律的 AI 腔。'
                    : 'Upload or paste excerpts from 1–2 published .tex papers written by you or your advisor to extract your authentic academic cadence, terminology, and notation habits.'}
                </p>
              </div>
              <div>
                <input
                  ref={sampleFileInputRef}
                  type="file"
                  accept=".tex,.txt,.md"
                  multiple
                  onChange={handleUploadSampleTex}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isExtractingProfile || isBusy}
                  onClick={() => sampleFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#55534E] bg-white border border-[#E3E3DF] hover:bg-[#EFEFED] rounded-[5px]"
                >
                  <Upload className="w-3.5 h-3.5 text-[#787774]" />
                  {isZh ? '导入代表作 .tex（可多选）' : 'Upload Reference .tex'}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="style-profile-name"
                className="text-xs font-medium text-[#55534E]"
              >
                {isZh ? '风格档案名称' : 'Profile Name'}
              </label>
              <input
                id="style-profile-name"
                type="text"
                value={profileNameInput}
                onChange={(e) => setProfileNameInput(e.target.value)}
                placeholder={isZh ? '例如：我的引力/宇宙学论文风格' : 'e.g., Gravity Group PRD Style'}
                className="w-full sm:w-80 rounded-[5px] border border-[#E3E3DF] bg-white px-3 py-1.5 text-xs text-[#37352F] focus:border-[#2383E2] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="style-sample-tex"
                className="text-xs font-medium text-[#55534E]"
              >
                {isZh ? '代表作 .tex 正文片段' : 'Representative .tex Excerpt(s)'}
              </label>
              <textarea
                id="style-sample-tex"
                rows={7}
                value={samplePapersText}
                onChange={(e) => setSamplePapersText(e.target.value)}
                spellCheck={false}
                placeholder={
                  isZh
                    ? '粘贴 1–2 篇过往论文的引言/推导/讨论章节 LaTeX 文本（建议 500–3000 词）...'
                    : 'Paste Introduction / Derivation / Discussion .tex sections from 1–2 of your published papers...'
                }
                className="w-full rounded-[5px] border border-[#E3E3DF] bg-white p-3 font-mono text-xs leading-relaxed text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono tabular-nums text-[#9B9A97]">
                {samplePapersText.trim().length} / 150+{' '}
                {isZh ? '字符（最少 150 字符）' : 'chars (min 150)'}
              </span>
              <button
                type="submit"
                disabled={isExtractingProfile || isBusy || samplePapersText.trim().length < 150}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap disabled:opacity-45"
              >
                {isExtractingProfile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {isExtractingProfile
                  ? isZh
                    ? '正在提炼学术风格...'
                    : 'Extracting Style Profile...'
                  : isZh
                  ? '提炼并保存风格记忆'
                  : 'Extract & Save Style Profile'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {/* Add Custom Rule Form (Notion Soft Surface Block) */}
          <form onSubmit={handleSubmit} className="rounded-lg bg-[#F7F7F5] p-5 space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-[14px] font-semibold text-[#37352F]">{t.addTitle}</h2>
              <p className="text-xs text-[#787774]">{t.addSubtitle}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="custom-rule-category"
                  className="text-xs font-medium text-[#55534E]"
                >
                  {t.categoryLabel}
                </label>
                <select
                  id="custom-rule-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RuleCategory)}
                  className="w-full rounded-[5px] border border-[#E3E3DF] bg-white px-2.5 py-2 text-xs text-[#37352F] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[lang][cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 space-y-1">
                <label
                  htmlFor="custom-rule-label"
                  className="text-xs font-medium text-[#55534E]"
                >
                  {t.ruleNameLabel}
                </label>
                <input
                  id="custom-rule-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={t.ruleNamePlaceholder}
                  className="w-full rounded-[5px] border border-[#E3E3DF] bg-white px-3 py-2 text-xs text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="custom-rule-description"
                className="text-xs font-medium text-[#55534E]"
              >
                {t.instructionLabel}
              </label>
              <input
                id="custom-rule-description"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.instructionPlaceholder}
                className="w-full rounded-[5px] border border-[#E3E3DF] bg-white px-3 py-2 text-xs text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!label.trim() || !description.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#2383E2] hover:bg-[#1B74CE] rounded-[5px] transition-colors whitespace-nowrap disabled:opacity-45"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.addBtn}
              </button>
            </div>
          </form>

          {/* Notion Database Filter & Search Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div
              className="inline-flex flex-wrap items-center gap-0.5 p-0.5 bg-[#F7F7F5] rounded-[6px] border border-[#EAEAE7]"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={categoryFilter === 'All'}
                onClick={() => setCategoryFilter('All')}
                className={`px-2.5 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
                  categoryFilter === 'All'
                    ? 'bg-white text-[#37352F] shadow-2xs'
                    : 'text-[#787774] hover:text-[#37352F]'
                }`}
              >
                {isZh ? '全部' : 'All'}
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap ${
                    categoryFilter === cat
                      ? 'bg-white text-[#37352F] shadow-2xs'
                      : 'text-[#787774] hover:text-[#37352F]'
                  }`}
                >
                  {CATEGORY_LABELS[lang][cat]}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search className="w-3.5 h-3.5 text-[#9B9A97] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isZh ? '筛选规则（如 Sepia、破折号）...' : 'Filter rules (e.g. Sepia, em-dash)...'
                }
                className="w-full rounded-[5px] border border-[#E3E3DF] bg-white pl-8 pr-3 py-1.5 text-xs text-[#37352F] placeholder:text-[#9B9A97] focus:border-[#2383E2] focus:outline-none focus:ring-2 focus:ring-[#2383E2]/15"
              />
            </div>
          </div>

          {/* Rules Grouped by Category (Notion Flat Hairline Database Rows) */}
          <div className="space-y-8">
            {visibleCategories.map((cat) => {
              const catRules = rules.filter((r) => {
                if (r.category !== cat) return false;
                if (!normalizedQuery) return true;
                const zh = !r.isCustom ? DEFAULT_RULE_ZH[r.id] : undefined;
                const haystack = [r.label, r.description, zh?.label ?? '', zh?.description ?? '']
                  .join(' ')
                  .toLowerCase();
                return haystack.includes(normalizedQuery);
              });

              if (catRules.length === 0) return null;
              const catEnabled = catRules.filter((r) => r.enabled).length;

              return (
                <section key={cat} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold text-[#37352F]">
                      {CATEGORY_LABELS[lang][cat]}
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-[#9B9A97]">
                      {catEnabled}/{catRules.length} {t.enabledSuffix}
                    </span>
                  </div>

                  <div className="border-t border-b border-[#EAEAE7] divide-y divide-[#EFEFED]">
                    {catRules.map((rule) => {
                      const localized =
                        lang === 'zh' && !rule.isCustom ? DEFAULT_RULE_ZH[rule.id] : undefined;
                      const displayLabel = localized?.label ?? rule.label;
                      const displayDesc = localized?.description ?? rule.description;

                      return (
                        <div
                          key={rule.id}
                          className="py-3.5 px-2 -mx-2 rounded hover:bg-[#FBFBFA] flex items-start justify-between gap-4 transition-colors"
                        >
                          <label className="flex items-start gap-3 cursor-pointer flex-1">
                            <input
                              type="checkbox"
                              checked={rule.enabled}
                              onChange={() => onToggleRule(rule.id)}
                              className="mt-0.5 h-4 w-4 rounded border-[#D3D3CE] text-[#2383E2] focus:ring-[#2383E2]/30"
                            />
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`text-[13.5px] font-medium ${
                                    rule.enabled
                                      ? 'text-[#37352F]'
                                      : 'text-[#9B9A97] line-through'
                                  }`}
                                >
                                  {displayLabel}
                                </span>
                                {rule.isCustom && (
                                  <span className="text-xs text-[#2383E2] font-medium">
                                    {t.customTag}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs leading-relaxed text-[#787774]">
                                {displayDesc}
                              </p>
                            </div>
                          </label>

                          {rule.isCustom && (
                            <button
                              type="button"
                              onClick={() => onDeleteRule(rule.id)}
                              className="p-1.5 text-[#9B9A97] hover:text-[#D44C47] hover:bg-[#FBE4E4]/60 rounded transition-colors shrink-0"
                              aria-label={`Delete ${displayLabel}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
