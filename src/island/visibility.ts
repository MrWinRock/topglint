export interface Visibility {
  fullscreen: boolean;
  override: boolean | null;
}

export function islandShown(state: Visibility, hide: boolean) {
  return state.override ?? !(hide && state.fullscreen);
}

// A manual hide lasts until explicitly reversed. Showing over a game
// applies to that fullscreen session only.
export function visibility(state: Visibility, action: { fullscreen: boolean } | { toggle: true; hide: boolean }): Visibility {
  if ("toggle" in action) {
    const show = !islandShown(state, action.hide);
    return { ...state, override: show && !state.fullscreen ? null : show };
  }
  if (state.fullscreen === action.fullscreen) return state;
  return { fullscreen: action.fullscreen, override: state.override === false ? false : null };
}
