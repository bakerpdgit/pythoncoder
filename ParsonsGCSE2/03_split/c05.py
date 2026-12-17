words = input("Enter a sentence: ").split(" ")
# start
longest = words[0]
for word in words:
    if len(word) > len(longest):
        longest = word
print("Longest word: " + longest)
    if len(word) >= len(longest): #distractor
# end
