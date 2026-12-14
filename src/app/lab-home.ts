/** 展示站地址，由构建时 VITE_LAB_HOME 注入；本地开发不设，工具站不渲染回链。 */
export const labHomeUrl = import.meta.env.VITE_LAB_HOME as string | undefined