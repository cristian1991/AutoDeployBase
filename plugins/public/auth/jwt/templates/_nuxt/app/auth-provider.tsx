import { defineComponent, h } from 'vue';

/**
 * Nuxt auth provider bridge.
 * Registered via generated Nuxt plugin from plugin-sdk.
 */
export const AuthProvider = defineComponent({
  name: 'AuthProvider',
  render() {
    return h('div', { style: 'display:none' });
  }
});
