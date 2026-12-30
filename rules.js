/* ============================================================
 * rules.js — 檢查規則設定（維護者只需要改這個檔案）
 * 所有規則都集中在 RULES 物件；app.js 只負責讀取設定並執行。
 * ============================================================ */
window.RULES = {
  // 規則 1：行首前綴
  prefix: "- ",

  // 規則 1：允許的分類標籤（區分大小寫；大小寫不同會給出修正建議）
  categories: ["Added", "Changed", "Fixed", "Removed", "Security"],

  // 規則 2：描述長度（以字元計，不含前綴、分類標籤與 PR 編號）
  minLength: 10,
  maxLength: 100,
  // 規則 2：結尾不得出現的標點
  forbiddenEndings: [".", "。", "．"],

  // 規則 3：PR 編號格式（必須出現在行內，預設要求在結尾）
  prPattern: /\(#(\d+)\)/,
  prAtEnd: true,

  // 規則 4：動詞檢查（只針對以英文字母開頭的描述）
  verbCheck: {
    enabled: true,
    // 以 ed / ing 結尾但其實是合法的字，不予提示
    allowWords: ["embed", "speed", "need", "feed", "seed", "bring", "string", "thing", "spring",
                 "ping", "sing", "bling", "king", "wing", "red", "shed", "bed", "sled", "proceed",
                 "exceed", "succeed", "indeed", "reed", "weed", "bleed", "breed", "hundred"],
    // 去掉 ed/ing 後需要補回 e 的動詞（如 Removed → Remove）
    eVerbs: ["remove", "update", "change", "deprecate", "improve", "resolve", "close", "use",
             "merge", "replace", "handle", "move", "make", "bump", "rename", "move", "reduce",
             "enable", "disable", "include", "exclude", "ensure", "prevent", "create", "delete",
             "generate", "migrate", "simplify", "adjust", "revise", "optimize", "organize",
             "serialize", "parse", "raise", "release", "restore", "store", "save", "share",
             "provide", "require", "describe", "declare", "configure", "compare", "separate",
             "validate", "initialize", "reuse", "increase", "decrease", "introduce", "replace",
             "revert", "force", "silence", "tune", "type", "scale", "name", "take", "like",
             "drive", "write", "persist", "lose", "choose", "throw", "ignore", "escape"],
    // 不規則過去式
    irregular: { "ran": "run", "made": "make", "took": "take", "wrote": "write", "got": "get",
                 "built": "build", "broke": "break", "fixed": "fix", "gave": "give" }
  },

  // 規則 5：重複偵測
  duplicates: {
    enabled: true,
    byText: true, // 描述相同（忽略大小寫與多餘空白）
    byPr: true    // 同一個 PR 編號被重複使用
  }
};
