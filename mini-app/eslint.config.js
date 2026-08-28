import js from '@eslint/js'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
	{ ignores: ['dist', 'coverage', 'node_modules'] },
	{
		extends: [js.configs.recommended, ...tseslint.configs.recommended],
		files: ['**/*.{ts,tsx}'],
		languageOptions: {
			ecmaVersion: 2020,
			globals: globals.browser,
		},
		plugins: {
			'react-hooks': reactHooks,
			'react-refresh': reactRefresh,
			'jsx-a11y': jsxA11y,
		},
		rules: {
			...reactHooks.configs.recommended.rules,
			...jsxA11y.flatConfigs.recommended.rules,
			'react-refresh/only-export-components': [
				'warn',
				{ allowConstantExport: true },
			],
			// no-explicit-any → error: оставшиеся точки расширения должны явно
			// типизироваться через unknown + narrowing или через Record<string, unknown>.
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/no-unused-vars': [
				'warn',
				{ argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
			],
			'react-hooks/exhaustive-deps': 'warn',
			// HeroUI и react-modal-sheet активно вешают onClick на div'ы (бэкдропы и т.п.)
			// — даунгрейдим до warn, чтобы не блокировать CI и видеть в редакторе.
			'jsx-a11y/click-events-have-key-events': 'warn',
			'jsx-a11y/no-static-element-interactions': 'warn',
			'jsx-a11y/no-noninteractive-element-interactions': 'warn',
			'jsx-a11y/label-has-associated-control': 'warn',
			// Эти стоит увидеть, но не падать в CI на legacy-картинках/role.
			'jsx-a11y/alt-text': 'warn',
			'jsx-a11y/aria-role': 'warn',
		},
	},
	// Тесты — отключаем строгие react-refresh правила.
	{
		files: ['**/*.{test,spec}.{ts,tsx}', 'src/test/**'],
		rules: {
			'react-refresh/only-export-components': 'off',
		},
	},
)
