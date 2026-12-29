import unittest
from train import validate
class ValidationTests(unittest.TestCase):
    def job(self):
        return dict(schema=1, checkpoint="owner/model", revision="a"*40,
                    train=[dict(prompt="one",answer="a"),dict(prompt="two",answer="b")],
                    evaluation=[dict(prompt="three",answer="c")])
    def test_valid(self):
        self.assertEqual(validate(self.job())["schema"], 1)
    def test_leak(self):
        job=self.job()
        job["evaluation"][0]["prompt"]="One"
        with self.assertRaises(ValueError):
            validate(job)
    def test_unpinned(self):
        job=self.job()
        job["revision"]="main"
        with self.assertRaises(ValueError):
            validate(job)
if __name__ == "__main__":
    unittest.main()
