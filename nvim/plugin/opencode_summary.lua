if vim.g.loaded_opencode_summary then
  return
end
vim.g.loaded_opencode_summary = true

vim.api.nvim_create_user_command("OpencodeSummary", function()
  require("opencode_summary").toggle()
end, {})
