word = input("Enter a word: ").lower()
# start
backwards = ""
for index in range(len(word) - 1, -1, -1):
    backwards = backwards + word[index]
if backwards == word:
    print(word + " is a palindrome")
else:
    print(word + " is not a palindrome")
for index in range(len(word), 0, -1): #distractor
# end
