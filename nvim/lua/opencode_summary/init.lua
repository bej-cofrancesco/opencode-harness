local M = {}

local state = {
  buf = nil,
  win = nil,
  timer = nil,
  path = nil,
}

local function project_key(directory)
  return directory:gsub("^/", ""):gsub("/", "__")
end

local function git_root()
  local result = vim.fs.root(0, { ".git" })
  if result then
    return result
  end
  return vim.fn.getcwd()
end

local function summary_path(directory)
  return vim.fn.expand("~/.local/share/opencode/summaries/" .. project_key(directory) .. "/latest.md")
end

local function ensure_buf()
  if state.buf and vim.api.nvim_buf_is_valid(state.buf) then
    return state.buf
  end

  state.buf = vim.api.nvim_create_buf(false, true)
  vim.bo[state.buf].buftype = "nofile"
  vim.bo[state.buf].bufhidden = "hide"
  vim.bo[state.buf].swapfile = false
  vim.bo[state.buf].filetype = "markdown"
  vim.bo[state.buf].modifiable = false
  vim.api.nvim_buf_set_name(state.buf, "opencode-summary")
  return state.buf
end

local function render(path)
  local buf = ensure_buf()
  local lines

  if vim.fn.filereadable(path) == 0 then
    lines = {
      "# OpenCode summary",
      "",
      "No agent edits yet.",
      "",
      "Start `opencode` in a tmux pane, then this sidebar will fill in as files change.",
    }
  else
    lines = vim.fn.readfile(path)
    if #lines == 0 then
      lines = { "# OpenCode summary", "", "(empty)" }
    end
  end

  vim.bo[buf].modifiable = true
  vim.api.nvim_buf_set_lines(buf, 0, -1, false, lines)
  vim.bo[buf].modifiable = false
  vim.bo[buf].modified = false
end

local function stop_watch()
  if state.timer then
    state.timer:stop()
    state.timer:close()
    state.timer = nil
  end
end

local function start_watch()
  stop_watch()
  state.timer = vim.uv.new_timer()
  state.timer:start(
    0,
    800,
    vim.schedule_wrap(function()
      if not state.win or not vim.api.nvim_win_is_valid(state.win) then
        stop_watch()
        return
      end
      render(state.path)
    end)
  )
end

function M.close()
  stop_watch()
  if state.win and vim.api.nvim_win_is_valid(state.win) then
    vim.api.nvim_win_close(state.win, true)
  end
  state.win = nil
end

function M.open()
  local directory = git_root()
  state.path = summary_path(directory)
  ensure_buf()
  render(state.path)

  if state.win and vim.api.nvim_win_is_valid(state.win) then
    vim.api.nvim_set_current_win(state.win)
    start_watch()
    return
  end

  vim.cmd("botright vsplit")
  state.win = vim.api.nvim_get_current_win()
  vim.api.nvim_win_set_buf(state.win, state.buf)
  vim.api.nvim_win_set_width(state.win, 42)
  vim.wo[state.win].wrap = true
  vim.wo[state.win].number = false
  vim.wo[state.win].relativenumber = false
  vim.wo[state.win].signcolumn = "no"
  vim.wo[state.win].winfixwidth = true
  start_watch()
end

function M.toggle()
  if state.win and vim.api.nvim_win_is_valid(state.win) then
    M.close()
    return
  end
  M.open()
end

function M.refresh()
  local directory = git_root()
  state.path = summary_path(directory)
  render(state.path)
end

function M.setup(opts)
  opts = opts or {}
  local toggle_key = opts.toggle or "<leader>os"
  local refresh_key = opts.refresh or "<leader>or"

  vim.keymap.set("n", toggle_key, M.toggle, { desc = "Toggle OpenCode summary" })
  vim.keymap.set("n", refresh_key, M.refresh, { desc = "Refresh OpenCode summary" })

  vim.api.nvim_create_user_command("OpencodeSummary", M.toggle, {})
  vim.api.nvim_create_user_command("OpencodeSummaryRefresh", M.refresh, {})
end

return M
