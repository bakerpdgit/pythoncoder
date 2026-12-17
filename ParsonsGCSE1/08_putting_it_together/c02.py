sentence = input("Enter a sentence: ").lower()
VOWELS = "aeiou"
# start
vowels = 0
for letter in sentence:
    if VOWELS.find(letter) != -1:
        vowels = vowels + 1
print("Vowels: " + str(vowels))
if VOWELS.find(letter) == -1: #distractor
# end
