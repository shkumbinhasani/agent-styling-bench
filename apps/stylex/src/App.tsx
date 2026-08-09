import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  main: {
    padding: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: 600,
    margin: 0,
  },
  text: {
    marginTop: 8,
    marginBottom: 0,
  },
});

export default function App() {
  return (
    <main {...stylex.props(styles.main)}>
      <h1 {...stylex.props(styles.title)}>StyleX</h1>
      <p {...stylex.props(styles.text)}>Styled with StyleX.</p>
    </main>
  );
}
