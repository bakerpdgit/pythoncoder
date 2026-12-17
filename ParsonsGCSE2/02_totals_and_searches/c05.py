VOWELS = "aeiou"
liked = []
# start
for count in range(5):
    word = input("Enter a word: ").lower()
    if word[0] == "p" and VOWELS.find(word[len(word) - 1]) != -1:
        liked.append(word)
print("Melissa likes " + str(liked))
    if word[0] == "p" or VOWELS.find(word[len(word) - 1]) != -1: #distractor
    if word[0] == "p" and VOWELS.find(word[len(word)]) != -1: #distractor
# end
